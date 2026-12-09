import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'controller.dart';
import 'design.dart';
import 'result.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const EntreToques());
}

final navigator = GlobalKey<NavigatorState>();
final messenger = GlobalKey<ScaffoldMessengerState>();

class EntreToques extends StatefulWidget {
  const EntreToques({super.key});
  @override
  State<EntreToques> createState() => _AppState();
}

class _AppState extends State<EntreToques> with WidgetsBindingObserver {
  String page = 'auth', user = '', error = '', activeFile = '';
  Json state = {};
  Analysis? result;
  SemanticsHandle? accessibility;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    accessibility = SemanticsBinding.instance.ensureSemantics();
    connect(onEvent, back);
  }

  @override
  void dispose() {
    accessibility?.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  bool back() {
    if (navigator.currentState?.canPop() ?? false) {
      navigator.currentState!.pop();
      return true;
    }
    if (page == 'result') {
      command('home');
      return true;
    }
    if (page == 'busy') {
      command('cancel');
      return true;
    }
    return false;
  }

  @override
  Future<bool> didPopRoute() async => back();
  void onEvent(String event, Json data) {
    if (!mounted) return;
    if (event == 'clock') {
      playback.value = Playback.from(data);
      return;
    }
    if (event == 'notice') {
      messenger.currentState?.showSnackBar(
        SnackBar(content: Text(data['message']), showCloseIcon: true),
      );
      return;
    }
    setState(() {
      switch (event) {
        case 'loginError':
          error = data['message'];
          break;
        case 'auth':
          page = 'auth';
          user = '';
          error = '';
          state = {};
          result = null;
          break;
        case 'home':
          page = 'home';
          user = data['user'] ?? '';
          error = '';
          state = data;
          result = null;
          break;
        case 'busy':
          activeFile = data['name'];
          page = 'busy';
          state = data;
          break;
        case 'progress':
          state = data;
          break;
        case 'result':
          page = 'result';
          result = Analysis(data);
          playback.value = const Playback();
          break;
      }
    });
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'EntreToques',
    theme: appTheme(),
    debugShowCheckedModeBanner: false,
    navigatorKey: navigator,
    scaffoldMessengerKey: messenger,
    locale: const Locale('es', 'MX'),
    supportedLocales: const [Locale('es', 'MX')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    home: Builder(
      builder: (context) => Scaffold(
        appBar: AppBar(
          toolbarHeight: 56,
          centerTitle: false,
          automaticallyImplyLeading: false,
          leading: page == 'result'
              ? IconButton(
                  tooltip: 'Mis análisis',
                  icon: const Icon(Icons.arrow_back_rounded),
                  onPressed: () => command('home'),
                )
              : null,
          titleSpacing: page == 'result' ? 0 : 18,
          title: const Brand(),
          bottom: const PreferredSize(
            preferredSize: Size.fromHeight(1),
            child: Divider(),
          ),
          actions: [
            if (user.isNotEmpty && page != 'busy')
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: PopupMenuButton<String>(
                  tooltip: 'Cuenta',
                  icon: const Icon(Icons.account_circle_outlined),
                  onSelected: (value) {
                    if (value == 'logout') command('logout');
                  },
                  itemBuilder: (context) => [
                    PopupMenuItem<String>(
                      enabled: false,
                      child: Text(
                        user,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const PopupMenuItem<String>(
                      value: 'logout',
                      child: ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: Icon(Icons.logout_rounded),
                        title: Text('Cerrar sesión'),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
        body: SafeArea(
          top: false,
          child: switch (page) {
            'auth' => AccountView(error: error),
            'home' => HomeView(data: state),
            'busy' => BusyView(file: activeFile, data: state),
            'result' => ResultView(result!),
            _ => const SizedBox.shrink(),
          },
        ),
      ),
    ),
  );
}

class BodyScroll extends StatelessWidget {
  const BodyScroll({super.key, required this.child, this.width = 600});
  final Widget child;
  final double width;
  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topCenter,
    child: ConstrainedBox(
      constraints: BoxConstraints(maxWidth: width),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 20, 16, 28),
        children: [child],
      ),
    ),
  );
}

class AccountView extends StatefulWidget {
  const AccountView({super.key, required this.error});
  final String error;
  @override
  State<AccountView> createState() => _AccountState();
}

class _AccountState extends State<AccountView> {
  final user = TextEditingController(), password = TextEditingController();
  bool create = false, obscure = true, sending = false;
  String shownError = '';
  @override
  void didUpdateWidget(AccountView old) {
    super.didUpdateWidget(old);
    shownError = widget.error;
    sending = false;
  }

  @override
  void dispose() {
    user.dispose();
    password.dispose();
    super.dispose();
  }

  void submit() {
    if (sending) return;
    FocusManager.instance.primaryFocus?.unfocus();
    if (user.text.trim().isEmpty || password.text.isEmpty) {
      setState(() => shownError = 'Escribe tu usuario y contraseña.');
      return;
    }
    setState(() {
      sending = true;
      shownError = '';
    });
    command('login', {
      'name': user.text,
      'password': password.text,
      'create': create,
    });
  }

  @override
  Widget build(BuildContext context) => BodyScroll(
    width: 460,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: ColoredBox(
            color: const Color(0xff283622),
            child: CustomPaint(
              painter: const Court(),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 20,
                  vertical: 23,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Label('ANÁLISIS DE VOLEIBOL', color: lime),
                    const SizedBox(height: 9),
                    Text(
                      'Del armado\nal remate',
                      style: Theme.of(context).textTheme.headlineMedium
                          ?.copyWith(
                            color: ink,
                            fontSize: 34,
                            height: 1.03,
                            fontWeight: FontWeight.w700,
                            letterSpacing: -1.15,
                          ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 24),
        SectionTitle(create ? 'Crear cuenta' : 'Iniciar sesión'),
        const SizedBox(height: 6),
        const Text(
          'Tu cuenta y tus videos se guardan en este teléfono.',
          style: TextStyle(color: muted, height: 1.4),
        ),
        const SizedBox(height: 17),
        AutofillGroup(
          child: Column(
            children: [
              TextField(
                controller: user,
                decoration: const InputDecoration(
                  labelText: 'Usuario',
                  prefixIcon: Icon(Icons.person_outline_rounded),
                ),
                autofillHints: const [AutofillHints.username],
                autocorrect: false,
                enableSuggestions: false,
                textInputAction: TextInputAction.next,
              ),
              const SizedBox(height: 12),
              TextField(
                controller: password,
                obscureText: obscure,
                autofillHints: [
                  create ? AutofillHints.newPassword : AutofillHints.password,
                ],
                onSubmitted: (_) => submit(),
                decoration: InputDecoration(
                  labelText: 'Contraseña',
                  helperText: create ? 'Al menos 6 caracteres' : null,
                  prefixIcon: const Icon(Icons.lock_outline_rounded),
                  suffixIcon: IconButton(
                    tooltip: obscure
                        ? 'Mostrar contraseña'
                        : 'Ocultar contraseña',
                    onPressed: () => setState(() => obscure = !obscure),
                    icon: Icon(
                      obscure
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        if (shownError.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Notice(shownError),
          ),
        const SizedBox(height: 16),
        FilledButton(
          onPressed: sending ? null : submit,
          child: Text(
            sending
                ? 'Abriendo…'
                : create
                ? 'Crear cuenta'
                : 'Entrar',
          ),
        ),
        const SizedBox(height: 4),
        TextButton(
          onPressed: sending
              ? null
              : () => setState(() {
                  create = !create;
                  shownError = '';
                }),
          child: Text(create ? 'Ya tengo una cuenta' : 'Crear una cuenta'),
        ),
      ],
    ),
  );
}

class HomeView extends StatelessWidget {
  const HomeView({super.key, required this.data});
  final Json data;
  @override
  Widget build(BuildContext context) {
    final rows = (data['rows'] as List?) ?? const [],
        message = data['message'] ?? '';
    return BodyScroll(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Mis análisis',
            style: TextStyle(
              fontSize: 31,
              fontWeight: FontWeight.w700,
              letterSpacing: -1,
            ),
          ),
          const SizedBox(height: 16),
          ClipRRect(
            borderRadius: BorderRadius.circular(18),
            child: ColoredBox(
              color: const Color(0xff273521),
              child: CustomPaint(
                painter: const Court(),
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(
                        Icons.sports_volleyball_outlined,
                        color: lime,
                        size: 27,
                      ),
                      const SizedBox(height: 12),
                      const SectionTitle('Analizar un video'),
                      const SizedBox(height: 5),
                      const Text(
                        'Elige una jugada para medir tu armado.',
                        style: TextStyle(color: muted, height: 1.4),
                      ),
                      const SizedBox(height: 16),
                      FilledButton.icon(
                        onPressed: () => command('pick'),
                        icon: const Icon(Icons.video_library_outlined),
                        label: const Text('Elegir video'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 26),
          const SectionTitle('Historial'),
          const SizedBox(height: 12),
          if (message.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Notice(message),
            ),
          if (data['loading'] == true)
            const LinearProgressIndicator()
          else if (rows.isEmpty)
            const Panel(
              child: Row(
                children: [
                  Icon(Icons.history_rounded, color: muted),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Aquí aparecerán los videos que analices.',
                      style: TextStyle(color: muted, height: 1.4),
                    ),
                  ),
                ],
              ),
            )
          else
            Panel(
              padding: EdgeInsets.zero,
              child: Column(
                children: [
                  for (var i = 0; i < rows.length; i++) ...[
                    if (i > 0) const Divider(),
                    Builder(
                      builder: (context) {
                        final row = rows[i],
                            date = DateTime.fromMillisecondsSinceEpoch(
                              row['date'],
                            ).toLocal();
                        final day = MaterialLocalizations.of(
                          context,
                        ).formatCompactDate(date);
                        return ListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 4,
                          ),
                          leading: const Icon(
                            Icons.movie_outlined,
                            color: lime,
                          ),
                          title: Text(
                            row['name'],
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w500),
                          ),
                          subtitle: Text(
                            '$day · ${row['count']} ${row['count'] == 1 ? 'armado' : 'armados'}',
                            style: const TextStyle(color: muted),
                          ),
                          trailing: const Icon(Icons.chevron_right_rounded),
                          onTap: () => command('open', {'id': row['id']}),
                        );
                      },
                    ),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class BusyView extends StatelessWidget {
  const BusyView({super.key, required this.file, required this.data});
  final String file;
  final Json data;
  @override
  Widget build(BuildContext context) {
    final p = valueOf(data['progress']).clamp(0, 1).toDouble();
    return BodyScroll(
      width: 480,
      child: Panel(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: const AspectRatio(
                aspectRatio: 16 / 9,
                child: HtmlElementView(viewType: 'cancha-scan'),
              ),
            ),
            const SizedBox(height: 16),
            SectionTitle(data['title'] ?? 'Abriendo el video'),
            const SizedBox(height: 6),
            Text(
              file,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: muted),
            ),
            const SizedBox(height: 22),
            LinearProgressIndicator(
              value: p,
              minHeight: 6,
              borderRadius: BorderRadius.circular(4),
              backgroundColor: line,
              color: lime,
            ),
            const SizedBox(height: 8),
            Text(
              '${(p * 100).round()} %${data['time'] == null ? '' : ' · ' + seconds(valueOf(data['time']))}',
              style: const TextStyle(fontFeatures: tabular),
            ),
            const SizedBox(height: 22),
            OutlinedButton(
              onPressed: () => command('cancel'),
              child: const Text('Cancelar análisis'),
            ),
          ],
        ),
      ),
    );
  }
}
