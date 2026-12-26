// The sketch's own functions, run on the chip over many inputs. The sketch is included unchanged. While it is read,
// three names are pointed elsewhere: Serial (to a register the simulator reads at full speed), delay (to a hook that
// reports what the servos were last told) and setup/loop (so this file can call them). MODE picks the run:
//   1  every whole millimetre in a square around the shoulder, through solveIK() and ikAngleToServo()
//   2  every pair of servo angles, through smoothMove()
//   3  setup(), then loop() with other points put in its waypoint list: the lines it prints, the angles it writes
//   4  the same as 3 for a few points, on the real serial line and the real delay(): for timing
// Built with -DSKETCH='"path/to/inverse_kinematics_arm.ino"' -DMODE=n.
#include <Arduino.h>

struct FastConsole : public Print {
  void begin(unsigned long) {}
  size_t write(uint8_t c) override { GPIOR0 = c; return 1; }
  using Print::write;
};
static FastConsole Fast;
static void hook_delay(unsigned long ms);
#if MODE != 4
#define Serial Fast
#define delay hook_delay
#endif
#define setup sketch_setup
#define loop sketch_loop
#include SKETCH
#undef Serial
#undef delay
#undef setup
#undef loop

static bool report;
static void hook_delay(unsigned long ms) {
  if (!report) return;
#if MODE == 2
  unsigned a = shoulderServo.readMicroseconds(), b = elbowServo.readMicroseconds();
  GPIOR0 = a & 0xff; GPIOR0 = a >> 8; GPIOR0 = b & 0xff; GPIOR0 = b >> 8;
#else
  Fast.print('~'); Fast.print(ms); Fast.print(' ');
  Fast.print(shoulderServo.readMicroseconds()); Fast.print(' '); Fast.println(elbowServo.readMicroseconds());
#endif
}
static void bits(float v) {
  union { float f; uint32_t u; } w;
  w.f = v;
  char b[9];
  for (int8_t i = 7; i >= 0; i--) { uint8_t d = w.u & 15; b[i] = d < 10 ? '0' + d : 'a' + d - 10; w.u >>= 4; }
  b[8] = 0;
  Fast.print(b);
}
static uint32_t seed = 0x2545f491;
static uint16_t rnd() { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return seed >> 8; }

void setup() {
#if MODE == 1
  // per target: x y, then either the line solveIK() prints when it is out of reach, or
  // R <theta1 bits> <theta2 bits> <S1> <S2> <theta1 as printed> <theta2 as printed> <S1 and S2 with an offset of 0>
  for (int xi = -GRID; xi <= GRID; xi++)
    for (int yi = -GRID; yi <= GRID; yi++) {
      float x = xi, y = yi;
      Fast.print(xi); Fast.print(' '); Fast.print(yi); Fast.print(' ');
      IKResult r = solveIK(x, y);
      if (!r.reachable) continue;
      Fast.print('R'); Fast.print(' '); bits(r.theta1_deg); Fast.print(' '); bits(r.theta2_deg); Fast.print(' ');
      Fast.print(ikAngleToServo(r.theta1_deg, 90.0f)); Fast.print(' '); Fast.print(ikAngleToServo(r.theta2_deg, 90.0f)); Fast.print(' ');
      Fast.print(r.theta1_deg, 1); Fast.print(' '); Fast.print(r.theta2_deg, 1);
      Fast.print(' '); Fast.print(ikAngleToServo(r.theta1_deg, 0.0f)); Fast.print(' '); Fast.println(ikAngleToServo(r.theta2_deg, 0.0f));
    }
#elif MODE == 2
  // the shoulder goes a to b while the elbow goes b to a. Each of the 41 steps is 4 bytes: the two pulse widths in
  // microseconds that the Servo library was left holding.
  report = true;
  for (int a = 0; a <= 180; a++)
    for (int b = a; b <= 180; b++) smoothMove(a, b, b, a, 40, 20);
#elif MODE == 4
  sketch_setup();
  Point2D *w = (Point2D *)waypoints;
  static const int16_t timed[][2] = {TIMED};
  for (unsigned n = 0; n < sizeof(timed) / sizeof(timed[0]); n++) {
    w[currentWaypoint].x = timed[n][0]; w[currentWaypoint].y = timed[n][1];
    sketch_loop();
  }
#elif MODE == 3
  report = true;
  sketch_setup();
  Point2D *w = (Point2D *)waypoints;
  static const int16_t fixed[][2] = {FIXED};
  const int NF = sizeof(fixed) / sizeof(fixed[0]);
  for (int n = 0; n < NF + RANDOMS; n++) {
    int xi, yi;
    if (n < NF) { xi = fixed[n][0]; yi = fixed[n][1]; }
    else { xi = (int)(rnd() % 441) - 220; yi = (int)(rnd() % 441) - 220; }
    w[currentWaypoint].x = xi; w[currentWaypoint].y = yi;
    Fast.print('#'); Fast.print(currentWaypoint); Fast.print(' '); Fast.print(xi); Fast.print(' '); Fast.println(yi);
    sketch_loop();
  }
#endif
  GPIOR1 = 1; // tells the simulator to stop
}
void loop() {}
