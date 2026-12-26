// Stand-in for a hobby servo: it only remembers the last angle it was sent.
#pragma once

#include <Arduino.h>

class Servo {
 public:
  int lastAngle = -1;
  long writes = 0;
  void setPeriodHertz(int) {}
  int attach(int, int, int) { return 1; }
  void write(int angle) { lastAngle = angle; ++writes; }
};
