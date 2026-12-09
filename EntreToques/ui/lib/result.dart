import 'photo.dart';
import 'package:flutter/material.dart';
import 'controller.dart';
import 'design.dart';

class ResultView extends StatefulWidget {
  const ResultView(this.analysis, {super.key});
  final Analysis analysis;
  @override
  State<ResultView> createState() => _ResultState();
}

class _ResultState extends State<ResultView> {
  int selected = 0;
  final playerKey = GlobalKey();
  bool details = false;
  void select(int index) {
    setState(() => selected = index);
    command('seek', {'time': widget.analysis.plays[index].start});
  }

  void jump(double time) {
    command('seek', {'time': time});
    final target = playerKey.currentContext;
    if (target != null)
      Scrollable.ensureVisible(
        target,
        duration: const Duration(milliseconds: 230),
        curve: Curves.easeOut,
      );
  }

  Future<void> inspect(Play play, int index) async {
    final image = play.images.length > index ? play.images[index] : null;
    final time = play.instant(index);
    command('seek', {'time': time});
    if (image == null) {
      jump(time);
      return;
    }
    final go = await showDialog<bool>(
      context: context,
      useSafeArea: false,
      builder: (context) => Dialog.fullscreen(
        backgroundColor: bg,
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ListTile(
                leading: IconButton(
                  tooltip: 'Cerrar fotograma',
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.close),
                ),
                title: Text(
                  play.contact(index),
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  '${play.label} · ${seconds(time)}',
                  style: const TextStyle(color: lime, fontFeatures: tabular),
                ),
              ),
              const Divider(),
              Expanded(
                child: ColoredBox(
                  color: const Color(0xff070b09),
                  child: InteractiveViewer(
                    minScale: 1,
                    maxScale: 5,
                    child: SizedBox.expand(
                      child: ContactPhoto(image, alt: play.contact(index)),
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(14),
                child: FilledButton.icon(
                  icon: const Icon(Icons.play_circle_outline_rounded),
                  onPressed: () => Navigator.pop(context, true),
                  label: const Text('Ver en el video'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (go == true && mounted) jump(time);
  }

  @override
  Widget build(BuildContext context) {
    final a = widget.analysis,
        plays = a.plays,
        p = plays.isEmpty ? null : plays[selected];
    final player = VideoPlayerCard(key: playerKey, analysis: a);
    final score = p != null
        ? _Score(
            play: p,
            plays: plays,
            selected: selected,
            onSelect: select,
            jump: jump,
          )
        : Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SectionTitle('Sin armados identificados'),
                if (a.reason.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    a.reason,
                    style: const TextStyle(color: muted, height: 1.4),
                  ),
                ],
              ],
            ),
          );
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 980),
        child: LayoutBuilder(
          builder: (context, box) {
            final wide = box.maxWidth >= 760;
            return SingleChildScrollView(
              key: const PageStorageKey('resultado'),
              padding: EdgeInsets.fromLTRB(
                wide ? 24 : 14,
                12,
                wide ? 24 : 14,
                28,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.movie_outlined, color: muted, size: 17),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Tooltip(
                          message: a.name,
                          child: Text(
                            a.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: muted,
                              fontSize: 14,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  if (wide)
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(flex: 5, child: score),
                        const SizedBox(width: 14),
                        Expanded(flex: 7, child: player),
                      ],
                    )
                  else ...[
                    score,
                    const SizedBox(height: 12),
                    player,
                  ],
                  if (a.notice.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 14),
                      child: Notice(a.notice),
                    ),
                  if (p != null) ...[
                    const SizedBox(height: 24),
                    Row(
                      children: [
                        const Expanded(
                          child: SectionTitle('Fotogramas de contacto'),
                        ),
                        const SizedBox(width: 8),
                        _SetLabel(p.label),
                      ],
                    ),
                    const SizedBox(height: 12),
                    if (wide)
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(child: _Shot(p, 0, () => inspect(p, 0))),
                          const SizedBox(width: 12),
                          Expanded(child: _Shot(p, 1, () => inspect(p, 1))),
                        ],
                      )
                    else ...[
                      _Shot(p, 0, () => inspect(p, 0)),
                      const SizedBox(height: 10),
                      _Shot(p, 1, () => inspect(p, 1)),
                    ],
                  ],
                  const SizedBox(height: 16),
                  Panel(
                    padding: EdgeInsets.zero,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        ListTile(
                          leading: const Icon(
                            Icons.timeline_rounded,
                            color: lime,
                          ),
                          title: const Text(
                            'Detalles del seguimiento',
                            style: TextStyle(fontWeight: FontWeight.w500),
                          ),
                          trailing: Icon(
                            details ? Icons.expand_less : Icons.expand_more,
                          ),
                          onTap: () => setState(() => details = !details),
                        ),
                        if (details)
                          Padding(
                            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  a.detected > 0
                                      ? 'Balón visible en ${a.detected} de ${a.frames} fotogramas analizados.'
                                      : 'El detector no localizó el balón con suficiente confianza.',
                                  style: const TextStyle(
                                    color: ink,
                                    height: 1.4,
                                  ),
                                ),
                                if (p != null && p.estimated) ...[
                                  const SizedBox(height: 6),
                                  Text(
                                    p.bodyOnly
                                        ? 'El tiempo se estimó por el cambio de dirección del balón cerca de los jugadores. Algún contacto de mano quedó sin confirmar.'
                                        : 'El tiempo se estimó por el cambio de dirección del balón y la posición de las manos.',
                                    style: const TextStyle(
                                      color: muted,
                                      height: 1.45,
                                    ),
                                  ),
                                  if (p.missingTop)
                                    const Text(
                                      'El balón salió por arriba del encuadre durante el vuelo.',
                                      style: TextStyle(
                                        color: muted,
                                        height: 1.45,
                                      ),
                                    ),
                                ],
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

class _SetLabel extends StatelessWidget {
  const _SetLabel(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(
      color: const Color(0xff35472e),
      borderRadius: BorderRadius.circular(8),
    ),
    child: Text(
      text,
      maxLines: 1,
      softWrap: false,
      style: const TextStyle(
        color: lime,
        fontSize: 14,
        fontWeight: FontWeight.w700,
      ),
    ),
  );
}

class _Score extends StatelessWidget {
  const _Score({
    required this.play,
    required this.plays,
    required this.selected,
    required this.onSelect,
    required this.jump,
  });
  final Play play;
  final List<Play> plays;
  final int selected;
  final ValueChanged<int> onSelect;
  final ValueChanged<double> jump;
  @override
  Widget build(BuildContext context) => Panel(
    color: const Color(0xff22301f),
    padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            const Icon(Icons.timer_outlined, color: lime, size: 19),
            const SizedBox(width: 7),
            const Expanded(
              child: Text(
                'Tiempo de armado',
                style: TextStyle(
                  color: ink,
                  fontSize: 16,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
            if (plays.length == 1) _SetLabel(play.label),
          ],
        ),
        if (plays.length > 1)
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: List.generate(
                  plays.length,
                  (i) => Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(plays[i].label, maxLines: 1, softWrap: false),
                      showCheckmark: false,
                      selected: i == selected,
                      onSelected: (_) => onSelect(i),
                    ),
                  ),
                ),
              ),
            ),
          ),
        const SizedBox(height: 3),
        Wrap(
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 10,
          children: [
            Text.rich(
              TextSpan(
                children: [
                  if (play.estimated)
                    const TextSpan(
                      text: '≈ ',
                      style: TextStyle(
                        fontSize: 27,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  TextSpan(text: play.duration.toStringAsFixed(2)),
                  const TextSpan(
                    text: ' s',
                    style: TextStyle(fontSize: 26, fontWeight: FontWeight.w500),
                  ),
                ],
              ),
              style: const TextStyle(
                color: lime,
                fontSize: 43,
                height: 1.17,
                letterSpacing: -1.2,
                fontWeight: FontWeight.w700,
                fontFeatures: tabular,
              ),
            ),
            if (play.estimated)
              const Text(
                'Estimado',
                style: TextStyle(
                  color: muted,
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                ),
              ),
          ],
        ),
        const SizedBox(height: 8),
        const Divider(),
        Row(
          children: [
            Expanded(
              child: _Mark(
                label: 'Inicio',
                time: play.start,
                onTap: () => jump(play.start),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _Mark(
                label: 'Final',
                time: play.end,
                onTap: () => jump(play.end),
              ),
            ),
          ],
        ),
      ],
    ),
  );
}

class _Mark extends StatelessWidget {
  const _Mark({required this.label, required this.time, required this.onTap});
  final String label;
  final double time;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: 'Ver $label en ${seconds(time)}',
    excludeSemantics: true,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: Align(
          alignment: Alignment.centerLeft,
          child: Wrap(
            spacing: 5,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(label, style: const TextStyle(color: muted, fontSize: 13)),
              Text(
                seconds(time),
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 14,
                  fontFeatures: tabular,
                ),
              ),
              const Icon(Icons.chevron_right_rounded, color: muted, size: 16),
            ],
          ),
        ),
      ),
    ),
  );
}

class VideoPlayerCard extends StatelessWidget {
  const VideoPlayerCard({super.key, required this.analysis});
  final Analysis analysis;
  @override
  Widget build(BuildContext context) => Panel(
    padding: EdgeInsets.zero,
    child: Column(
      children: [
        LayoutBuilder(
          builder: (context, box) {
            return ValueListenableBuilder<Playback>(
              valueListenable: playback,
              child: const HtmlElementView(viewType: 'cancha-video'),
              builder: (context, state, stage) {
                final portrait =
                    state.aspect > 0 && state.aspect < .9 && !state.cropped;
                final height =
                    (portrait ? box.maxWidth * .82 : box.maxWidth * 9 / 16)
                        .clamp(120.0, 330.0);
                return SizedBox(
                  height: height,
                  width: double.infinity,
                  child: stage,
                );
              },
            );
          },
        ),
        ValueListenableBuilder<Playback>(
          valueListenable: playback,
          builder: (context, state, _) {
            final millis = (analysis.step * 1000).round(),
                duration = analysis.duration;
            return Padding(
              padding: const EdgeInsets.fromLTRB(9, 3, 9, 4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      IconButton.filled(
                        tooltip: state.playing ? 'Pausar' : 'Reproducir',
                        onPressed: () => command('play'),
                        icon: Icon(
                          state.playing
                              ? Icons.pause_rounded
                              : Icons.play_arrow_rounded,
                        ),
                      ),
                      Expanded(
                        child: Semantics(
                          label: 'Posición del video',
                          child: Slider(
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            value: state.time.clamp(0.0, duration),
                            max: duration > 0 ? duration : 1,
                            onChanged: duration > 0
                                ? (t) => command('seek', {
                                    'time': t,
                                    'pause': false,
                                  })
                                : null,
                            semanticFormatterCallback: seconds,
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.only(right: 4),
                        child: Text(
                          seconds(state.time),
                          style: const TextStyle(
                            fontSize: 14,
                            color: ink,
                            fontFeatures: tabular,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                  Wrap(
                    spacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      _Step(
                        icon: Icons.skip_previous_rounded,
                        text: '−$millis ms',
                        label: 'Retroceder un fotograma',
                        action: () => command('step', {'delta': -1}),
                      ),
                      _Step(
                        icon: Icons.skip_next_rounded,
                        text: '+$millis ms',
                        label: 'Avanzar un fotograma',
                        action: () => command('step', {'delta': 1}),
                      ),
                      if (state.canCrop)
                        _Step(
                          icon: Icons.crop_free_rounded,
                          text: state.cropped ? 'Ver completo' : 'Ver cancha',
                          label: state.cropped
                              ? 'Ver encuadre completo'
                              : 'Acercar a la cancha',
                          action: () => command('crop'),
                        ),
                    ],
                  ),
                ],
              ),
            );
          },
        ),
        const Divider(),
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          child: Align(
            alignment: Alignment.centerLeft,
            child: Wrap(
              spacing: 15,
              runSpacing: 4,
              children: [
                _Legend(false, 'Trayectoria'),
                _Legend(true, 'Balón observado'),
              ],
            ),
          ),
        ),
      ],
    ),
  );
}

class _Step extends StatelessWidget {
  const _Step({
    required this.icon,
    required this.text,
    required this.label,
    required this.action,
  });
  final IconData icon;
  final String text, label;
  final VoidCallback action;
  @override
  Widget build(BuildContext context) => Tooltip(
    message: label,
    child: TextButton.icon(
      onPressed: action,
      icon: Icon(icon, size: 16),
      label: Text(
        text,
        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
      ),
      style: TextButton.styleFrom(
        foregroundColor: ink,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        minimumSize: const Size(48, 48),
      ),
    ),
  );
}

class _Legend extends StatelessWidget {
  const _Legend(this.dot, this.name);
  final bool dot;
  final String name;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: dot ? 7 : 18,
        height: dot ? 7 : 3,
        decoration: BoxDecoration(
          color: dot ? warm : lime,
          borderRadius: BorderRadius.circular(4),
        ),
      ),
      const SizedBox(width: 6),
      Text(
        name,
        style: const TextStyle(
          color: muted,
          fontSize: 12,
          fontWeight: FontWeight.w500,
        ),
      ),
    ],
  );
}

class _Shot extends StatelessWidget {
  const _Shot(this.play, this.index, this.onTap);
  final Play play;
  final int index;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final String? image = play.images.length > index
        ? play.images[index]
        : null;
    final center = play.centers.length > index ? play.centers[index] : (.5, .5);
    final caption = play.contact(index), time = seconds(play.instant(index));
    return Semantics(
      button: true,
      label: 'Ampliar $caption, $time',
      excludeSemantics: true,
      child: Panel(
        padding: EdgeInsets.zero,
        child: InkWell(
          onTap: onTap,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (image != null)
                LayoutBuilder(
                  builder: (context, box) => SizedBox(
                    height: (box.maxWidth * .40).clamp(108.0, 190.0),
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        ContactPhoto(image, center: center, cover: true),
                        Align(
                          alignment: Alignment.topRight,
                          child: Container(
                            margin: const EdgeInsets.all(8),
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: const Color(0xc418201a),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(
                              Icons.zoom_in_rounded,
                              size: 17,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 10,
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Label(index == 0 ? 'Inicio' : 'Final', color: lime),
                          Text(
                            caption,
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      time,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                        fontFeatures: tabular,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
