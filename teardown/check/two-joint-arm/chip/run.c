// Runs an Arduino Uno firmware in simavr and logs, in simulated time, what leaves the board:
//   U <t us> <byte>              a byte handed to the serial port
//   P <pin> <t us> <width us>    a pulse on pin 9 or pin 10: when it began and how long it lasted
//   W <t us> <servo> <angle>     a call of Servo::write(int), with WATCH_WRITE=<its address in hex>
//   E <t us>                     the end of the run
//
//   run <firmware.elf> <seconds> [console file]
//
// With a console file, bytes the firmware writes to GPIOR0 go there raw (drive.cpp prints through that register,
// so a sweep is not held to 9600 baud), and a write to GPIOR1 ends the run.
#include <simavr/sim_avr.h>
#include <simavr/sim_elf.h>
#include <simavr/avr_ioport.h>
#include <simavr/avr_uart.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static avr_t *avr;
static uint64_t rise[2];
static int high[2];
static FILE *console;
static double us(uint64_t cycles) { return cycles * 1e6 / 16000000.0; }

static void pin_hook(struct avr_irq_t *irq, uint32_t value, void *param) {
  int k = (int)(intptr_t)param;
  if (value && !high[k]) { rise[k] = avr->cycle; high[k] = 1; }
  else if (!value && high[k]) { printf("P %d %.1f %.2f\n", k ? 10 : 9, us(rise[k]), us(avr->cycle - rise[k])); high[k] = 0; }
}
static void uart_hook(struct avr_irq_t *irq, uint32_t value, void *param) { printf("U %.1f %u\n", us(avr->cycle), value & 0xff); }
static void console_hook(struct avr_t *a, avr_io_addr_t addr, uint8_t v, void *param) { if (console) fputc(v, console); }
static void stop_hook(struct avr_t *a, avr_io_addr_t addr, uint8_t v, void *param) { a->state = cpu_Done; }

int main(int argc, char **argv) {
  if (argc < 3) { fprintf(stderr, "run <firmware.elf> <seconds> [console file]\n"); return 2; }
  elf_firmware_t f;
  memset(&f, 0, sizeof f);
  if (elf_read_firmware(argv[1], &f)) { fprintf(stderr, "cannot read %s\n", argv[1]); return 2; }
  avr = avr_make_mcu_by_name("atmega328p");
  avr_init(avr);
  avr_load_firmware(avr, &f);
  avr->frequency = 16000000;
  uint32_t flags = 0;
  avr_ioctl(avr, AVR_IOCTL_UART_GET_FLAGS('0'), &flags);
  flags &= ~AVR_UART_FLAG_STDIO;
  avr_ioctl(avr, AVR_IOCTL_UART_SET_FLAGS('0'), &flags);
  avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('B'), 1), pin_hook, (void *)0); /* pin 9 */
  avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('B'), 2), pin_hook, (void *)1); /* pin 10 */
  avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_UART_GETIRQ('0'), UART_IRQ_OUTPUT), uart_hook, NULL);
  if (argc > 3) console = fopen(argv[3], "wb");
  avr_register_io_write(avr, 0x3e, console_hook, NULL); /* GPIOR0 */
  avr_register_io_write(avr, 0x4a, stop_hook, NULL);    /* GPIOR1 */
  uint64_t end = (uint64_t)(atof(argv[2]) * 16000000.0);
  const char *ww = getenv("WATCH_WRITE");
  avr_flashaddr_t watch = ww ? (avr_flashaddr_t)strtoul(ww, NULL, 16) : 0;
  while (avr->cycle < end) {
    /* on entry to Servo::write(int): the object is in r25:r24 and the angle in r23:r22 */
    if (watch && avr->pc == watch)
      printf("W %.1f %u %d\n", us(avr->cycle), avr->data[24] | (avr->data[25] << 8), (int16_t)(avr->data[22] | (avr->data[23] << 8)));
    int s = avr_run(avr);
    if (s == cpu_Done || s == cpu_Crashed) break;
  }
  if (console) fclose(console);
  printf("E %.1f\n", us(avr->cycle));
  return 0;
}
