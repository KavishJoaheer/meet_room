import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'config/api_config.dart';
import 'state/auth_provider.dart';
import 'screens/login_screen.dart';
import 'screens/dashboard_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    // Brand color palette
    const deepNavy = Color(0xFF0B1F3B);      // Primary base color
    const skyBlue = Color(0xFF4DA3FF);      // Accent: tech / focus
    const limeGreen = Color(0xFF7ED957);    // Success / availability
    // const magenta = Color(0xFFEE4C9B);   // Accent (ready for future use)
    // const warmOrange = Color(0xFFFFA43A); // Accent for important interactions

    return ChangeNotifierProvider(
      create: (_) => AuthProvider(),
      child: MaterialApp(
        title: 'Meeting Room Booking',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          useMaterial3: true,
          colorScheme: ColorScheme(
            brightness: Brightness.light,
            primary: deepNavy,
            onPrimary: Colors.white,
            secondary: skyBlue,
            onSecondary: Colors.white,
            surface: Colors.white,
            onSurface: const Color(0xFF1C2230),
            background: const Color(0xFFF4F6FB),
            onBackground: const Color(0xFF1C2230),
            error: Colors.redAccent,
            onError: Colors.white,
          ),
          primaryColor: deepNavy,
          scaffoldBackgroundColor: const Color(0xFFF4F6FB),
          appBarTheme: const AppBarTheme(
            centerTitle: true,
            elevation: 0,
            backgroundColor: deepNavy,
            foregroundColor: Colors.white,
          ),
          elevatedButtonTheme: ElevatedButtonThemeData(
            style: ElevatedButton.styleFrom(
              backgroundColor: deepNavy,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
              textStyle: const TextStyle(
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          inputDecorationTheme: InputDecorationTheme(
            filled: true,
            fillColor: Colors.white,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: deepNavy.withOpacity(0.1)),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: BorderSide(color: deepNavy.withOpacity(0.12)),
            ),
            focusedBorder: const OutlineInputBorder(
              borderRadius: BorderRadius.all(Radius.circular(10)),
              borderSide: BorderSide(color: skyBlue, width: 1.5),
            ),
          ),
          snackBarTheme: SnackBarThemeData(
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
        home: Consumer<AuthProvider>(
          builder: (context, authProvider, _) {
            // Always show login screen first, don't auto-login
            if (authProvider.isAuthenticated && !authProvider.isLoading) {
              return const DashboardScreen();
            }
            return const LoginScreen();
          },
        ),
      ),
    );
  }
}
