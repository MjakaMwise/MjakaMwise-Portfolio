// A stand-in for the parts of Arduino that RoboticArmControl.ino uses, so the
// sketch itself can be compiled and run on a desktop. Nothing here knows about
// arms: it only supplies PI, constrain(), String, the serial ports and delay().
#pragma once

#include <ctype.h>
#include <math.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <deque>
#include <string>

// These two are copied from the ESP32 core's Arduino.h, because the arithmetic
// depends on them: PI is a double, and constrain() is a macro.
#define PI 3.1415926535897932384626433832795
#define constrain(amt, low, high) ((amt) < (low) ? (low) : ((amt) > (high) ? (high) : (amt)))

inline bool isDigit(int c) { return isdigit(c) != 0; }

extern unsigned long simulatedMs;
inline void delay(unsigned long ms) { simulatedMs += ms; }

class String {
 public:
  String(const char* text = "") : t(text ? text : "") {}
  String(const std::string& text) : t(text) {}
  unsigned int length() const { return (unsigned int)t.size(); }
  const char* c_str() const { return t.c_str(); }
  char operator[](unsigned int i) const { return i < t.size() ? t[i] : 0; }
  String& operator+=(char c) { t += c; return *this; }
  bool operator==(const String& other) const { return t == other.t; }
  bool operator!=(const String& other) const { return t != other.t; }
  int indexOf(char c, unsigned int from = 0) const {
    if (from >= t.size()) return -1;
    size_t at = t.find(c, from);
    return at == std::string::npos ? -1 : (int)at;
  }
  bool startsWith(const String& start) const { return t.compare(0, start.t.size(), start.t) == 0; }
  String substring(unsigned int from) const { return substring(from, (unsigned int)t.size()); }
  String substring(unsigned int from, unsigned int to) const {
    if (from > to) { unsigned int swap = from; from = to; to = swap; }
    if (from >= t.size()) return String();
    if (to > t.size()) to = (unsigned int)t.size();
    return String(t.substr(from, to - from));
  }
  long toInt() const { return atol(t.c_str()); }
  float toFloat() const { return (float)atof(t.c_str()); }
  void toUpperCase() { for (char& c : t) c = (char)toupper((unsigned char)c); }
  void trim() {
    size_t first = 0, last = t.size();
    while (first < last && isspace((unsigned char)t[first])) ++first;
    while (last > first && isspace((unsigned char)t[last - 1])) --last;
    t = t.substr(first, last - first);
  }
 private:
  std::string t;
};

// Everything a port is told to print is kept as text, so the harness can show it.
class Print {
 public:
  std::string printed;
  size_t print(const char* text) { printed += text; return strlen(text); }
  size_t print(const String& text) { return print(text.c_str()); }
  size_t println(const char* text = "") { size_t n = print(text); printed += "\n"; return n + 1; }
  size_t println(const String& text) { return println(text.c_str()); }
  size_t printf(const char* format, ...) __attribute__((format(printf, 2, 3))) {
    char text[512];
    va_list values;
    va_start(values, format);
    vsnprintf(text, sizeof text, format, values);
    va_end(values);
    return print(text);
  }
};

class Stream : public Print {
 public:
  std::deque<char> incoming;
  int available() { return (int)incoming.size(); }
  int read() {
    if (incoming.empty()) return -1;
    char c = incoming.front();
    incoming.pop_front();
    return (unsigned char)c;
  }
};

class HardwareSerial : public Stream {
 public:
  void begin(unsigned long) {}
};
extern HardwareSerial Serial;
