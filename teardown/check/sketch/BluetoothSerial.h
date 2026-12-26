// Stand-in for the ESP32 BluetoothSerial library: a port that keeps what is printed.
#pragma once

#include <Arduino.h>

class BluetoothSerial : public Stream {
 public:
  bool begin(const String&) { return true; }
};
