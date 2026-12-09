import 'photo.dart';
import 'package:flutter/material.dart';

const bg = Color(0xff101713),
    panel = Color(0xff1b251e),
    line = Color(0xff364239);
const lime = Color(0xffc2f77a),
    ink = Color(0xfff3f5ed),
    muted = Color(0xffb7c2b7),
    warm = Color(0xffffab77);
const field = Color(0xff141d17), onLime = Color(0xff14220b);
const tabular = [FontFeature.tabularFigures()];
const panelShape = RoundedRectangleBorder(
  borderRadius: BorderRadius.all(Radius.circular(18)),
  side: BorderSide(color: line),
);

ThemeData appTheme() {
  const base = ColorScheme.dark(
    primary: lime,
    onPrimary: onLime,
    surface: bg,
    onSurface: ink,
    onSurfaceVariant: muted,
    secondary: warm,
    outline: line,
    error: Color(0xffffae9d),
  );
  final outline = OutlineInputBorder(
    borderRadius: BorderRadius.circular(12),
    borderSide: const BorderSide(color: line),
  );
  return ThemeData(
    useMaterial3: true,
    colorScheme: base,
    fontFamily: 'Cancha',
    scaffoldBackgroundColor: bg,
    visualDensity: VisualDensity.standard,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    appBarTheme: const AppBarTheme(
      backgroundColor: bg,
      scrolledUnderElevation: 0,
      foregroundColor: ink,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: field,
      border: outline,
      enabledBorder: outline,
      focusedBorder: outline.copyWith(
        borderSide: const BorderSide(color: lime, width: 1.6),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 50),
        foregroundColor: onLime,
        backgroundColor: lime,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(13)),
        textStyle: const TextStyle(
          fontFamily: 'Cancha',
          fontSize: 16,
          fontWeight: FontWeight.w700,
        ),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 48),
        foregroundColor: ink,
        side: const BorderSide(color: line),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    sliderTheme: const SliderThemeData(
      activeTrackColor: lime,
      inactiveTrackColor: line,
      thumbColor: lime,
      trackHeight: 4,
    ),
    dividerTheme: const DividerThemeData(color: line, space: 1, thickness: 1),
  );
}

class Panel extends StatelessWidget {
  const Panel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.color = panel,
  });
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color color;
  @override
  Widget build(BuildContext context) => Material(
    color: color,
    shape: panelShape,
    clipBehavior: Clip.antiAlias,
    child: Padding(padding: padding, child: child),
  );
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: Text(
      text,
      style: const TextStyle(
        fontSize: 20,
        height: 1.2,
        fontWeight: FontWeight.w700,
        letterSpacing: -.35,
      ),
    ),
  );
}

class Label extends StatelessWidget {
  const Label(this.text, {super.key, this.color = muted});
  final String text;
  final Color color;
  @override
  Widget build(BuildContext context) => Text(
    text,
    style: TextStyle(
      fontSize: 13,
      height: 1.35,
      fontWeight: FontWeight.w500,
      color: color,
    ),
  );
}

class Notice extends StatelessWidget {
  const Notice(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Padding(
          padding: EdgeInsets.only(top: 2),
          child: Icon(Icons.info_outline_rounded, size: 18, color: warm),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(text, style: const TextStyle(color: ink, height: 1.4)),
        ),
      ],
    ),
  );
}

class Brand extends StatelessWidget {
  const Brand({super.key});
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      const SizedBox(width: 31, height: 31, child: ContactPhoto('ball.png')),
      const SizedBox(width: 8),
      const Flexible(
        child: Text.rich(
          TextSpan(
            text: 'Entre',
            children: [
              TextSpan(
                text: 'Toques',
                style: TextStyle(color: lime),
              ),
            ],
          ),
          maxLines: 1,
          style: TextStyle(
            fontSize: 21,
            letterSpacing: -.9,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    ],
  );
}

// Schematic court lines provide a quiet backdrop to the account and upload panels.
class Court extends CustomPainter {
  const Court();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    final p = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4
      ..color = lime.withValues(alpha: .20);
    canvas.translate(size.width * .84, size.height * .54);
    canvas.rotate(-.27);
    final w = size.height * .93, h = w * 1.72;
    canvas.drawRect(
      Rect.fromCenter(center: Offset.zero, width: w, height: h),
      p,
    );
    for (final y in [-h / 6, 0.0, h / 6]) {
      canvas.drawLine(Offset(-w / 2, y), Offset(w / 2, y), p);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(Court old) => false;
}
