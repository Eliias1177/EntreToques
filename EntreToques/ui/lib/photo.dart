import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show PlatformViewHitTestBehavior;
import 'package:web/web.dart' as web;

/// Uses the same image decoder as the video element on Android WebView.
/// Flutter sizes, clips, zooms and handles touch for the image.
class ContactPhoto extends StatelessWidget {
  const ContactPhoto(
    this.source, {
    super.key,
    this.center = (.5, .5),
    this.cover = false,
    this.alt = '',
  });
  final String source, alt;
  final (double, double) center;
  final bool cover;
  @override
  Widget build(BuildContext context) => HtmlElementView.fromTagName(
    key: ValueKey((source, cover, center)),
    tagName: 'img',
    hitTestBehavior: PlatformViewHitTestBehavior.transparent,
    onElementCreated: (el) {
      final img = el as web.HTMLImageElement;
      img.alt = alt;
      img.draggable = false;
      img.style
        ..width = '100%'
        ..height = '100%'
        ..display = 'block'
        ..objectFit = cover ? 'cover' : 'contain'
        ..objectPosition = '${center.$1 * 100}% ${center.$2 * 100}%'
        ..pointerEvents = 'none';
      img.src = source;
    },
  );
}
