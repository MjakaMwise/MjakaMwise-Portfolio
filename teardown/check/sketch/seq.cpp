// Feeds command lines to the real sketch, compiled on a desktop with stand-in Arduino headers, and prints what it
// answers as JSON lines. "seq" keeps the servo angles from one command to the next; "home" starts each at 90.
#include <Arduino.h>
#include SKETCH
#include <fstream>
#include <string>

HardwareSerial Serial;
unsigned long simulatedMs = 0;

static std::string esc(const std::string& s) {
  std::string o;
  for (unsigned char c : s) {
    if (c == '"' || c == '\\') { o += '\\'; o += (char)c; }
    else if (c == '\n') o += "\\n";
    else o += (char)c;
  }
  return o;
}

int main(int n, char** w) {
  std::string mode = n > 1 ? w[1] : "seq";
  std::ifstream in(n > 2 ? w[2] : "");
  for (int i = 0; i < NUM_SERVOS; ++i) s[i].angle = 90;
  for (std::string line; std::getline(in, line);) {
    if (line.empty()) continue;
    if (mode == "home") for (int i = 0; i < NUM_SERVOS; ++i) s[i].angle = 90;
    SerialBT.printed.clear();
    unsigned long t0 = simulatedMs;
    handleLine(String(line));
    printf("{\"cmd\":\"%s\",\"out\":\"%s\",\"angles\":[%d,%d,%d,%d],\"ms\":%lu}\n", esc(line).c_str(),
           esc(SerialBT.printed).c_str(), s[0].angle, s[1].angle, s[2].angle, s[3].angle, simulatedMs - t0);
  }
  return 0;
}
