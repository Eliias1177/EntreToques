import 'dart:convert';
import 'dart:js_interop';
import 'dart:ui_web' as ui_web;
import 'package:flutter/foundation.dart';
import 'package:web/web.dart' as web;

@JS('etApp.listen')
external void _listen(JSFunction callback, JSFunction back);
@JS('etApp.command')
external void _command(JSString action, JSString argument);
@JS('etApp.media')
external web.HTMLElement _media();
@JS('etApp.scan')
external web.HTMLElement _scan();

typedef Json = Map<String, dynamic>;

void command(String action, [Json data = const {}]) =>
    _command(action.toJS, jsonEncode(data).toJS);

void connect(void Function(String, Json) receive, bool Function() back) {
  ui_web.platformViewRegistry.registerViewFactory(
    'cancha-video',
    (int _) => _media(),
  );
  ui_web.platformViewRegistry.registerViewFactory(
    'cancha-scan',
    (int _) => _scan(),
  );
  _listen(
    ((JSString event, JSString payload) {
      receive(event.toDart, jsonDecode(payload.toDart) as Json);
    }).toJS,
    (() => back().toJS).toJS,
  );
}

double valueOf(dynamic value, [double fallback = 0]) =>
    value is num ? value.toDouble() : fallback;
String seconds(double time) => '${time.toStringAsFixed(2)} s';

class Play {
  Play(Json json)
    : number = json['n'] as int,
      start = valueOf(json['start']),
      end = valueOf(json['end']),
      duration = valueOf(json['duration']),
      estimated = json['estimated'] == true,
      bodyOnly = json['bodyOnly'] == true,
      missingTop = json['missingTop'] == true,
      antenna = json['type'] == 'antena',
      centers = (json['centers'] as List)
          .map(
            (p) => (
              valueOf(p[0], .5).clamp(0, 1).toDouble(),
              valueOf(p[1], .5).clamp(0, 1).toDouble(),
            ),
          )
          .toList(),
      images = (json['images'] as List? ?? const [])
          .map<String?>(
            (entry) => entry is String && entry.startsWith('data:image/')
                ? entry
                : null,
          )
          .toList();
  final int number;
  final double start, end, duration;
  final bool estimated, bodyOnly, missingTop, antenna;
  final List<(double, double)> centers;
  final List<String?> images;
  String get label => 'S$number';
  String contact(int index) => index == 0
      ? (estimated ? 'Posible toque del armador' : 'Toque del armador')
      : (antenna
            ? 'Cruce de antena'
            : estimated
            ? 'Posible remate'
            : 'Remate');
  double instant(int index) => index == 0 ? start : end;
}

class Analysis {
  Analysis(Json json)
    : name = json['name'] ?? '',
      duration = valueOf(json['duration']),
      step = valueOf(json['step'], 1 / 30),
      frames = json['frames'] ?? 0,
      detected = json['detected'] ?? 0,
      reason = json['reason'] ?? '',
      notice = json['message'] ?? '',
      plays = (json['sets'] as List).map((s) => Play(s as Json)).toList();
  final String name, reason, notice;
  final double duration, step;
  final int detected, frames;
  final List<Play> plays;
}

class Playback {
  const Playback({
    this.time = 0,
    this.playing = false,
    this.canCrop = false,
    this.cropped = false,
    this.aspect = 0,
  });
  Playback.from(Json obj)
    : time = valueOf(obj['time']),
      playing = obj['playing'] == true,
      canCrop = obj['canCrop'] == true,
      cropped = obj['cropped'] == true,
      aspect = valueOf(obj['aspect']);
  final double time, aspect;
  final bool playing, canCrop, cropped;
}

final playback = ValueNotifier<Playback>(const Playback());
