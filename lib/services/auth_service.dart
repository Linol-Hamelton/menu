import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:flutter/foundation.dart';

import '../models/auth_models.dart';

class AuthService {
  final FirebaseAuth _firebaseAuth = FirebaseAuth.instance;
  final FirebaseFirestore _firestore = FirebaseFirestore.instance;
  final GoogleSignIn _googleSignIn = GoogleSignIn();

  // Stream текущего пользователя
  Stream<AuthUser?> get authStateChanges {
    return _firebaseAuth.authStateChanges().map((User? user) {
      if (user == null) return null;
      return AuthUser.fromFirebaseUser(user);
    });
  }

  // Получить текущего пользователя
  AuthUser? get currentUser {
    final user = _firebaseAuth.currentUser;
    if (user == null) return null;
    return AuthUser.fromFirebaseUser(user);
  }

  // Проверить, авторизован ли пользователь
  bool get isAuthenticated => _firebaseAuth.currentUser != null;

  // ========== SIGN UP (новый пользователь) ==========

  Future<AuthUser> signUp({
    required String email,
    required String password,
    required String displayName,
  }) async {
    try {
      // Валидация
      if (email.isEmpty) throw AuthException(
        message: 'Email cannot be empty',
        code: 'invalid-email',
      );
      if (password.length < 8) throw AuthException(
        message: 'Password must be at least 8 characters',
        code: 'weak-password',
      );
      if (displayName.isEmpty) throw AuthException(
        message: 'Display name cannot be empty',
        code: 'invalid-display-name',
      );

      // Создаём пользователя в Firebase Auth
      final UserCredential userCredential = await _firebaseAuth.createUserWithEmailAndPassword(
        email: email.trim(),
        password: password,
      );

      // Установить display name
      await userCredential.user!.updateDisplayName(displayName);

      // Создаём профиль в Firestore
      await _createUserProfile(
        uid: userCredential.user!.uid,
        email: email.trim(),
        displayName: displayName,
      );

      return AuthUser.fromFirebaseUser(userCredential.user!);
    } on FirebaseAuthException catch (e) {
      throw AuthException.fromFirebaseAuth(e);
    }
  }

  // ========== SIGN IN (существующий пользователь) ==========

  Future<AuthUser> signIn({
    required String email,
    required String password,
  }) async {
    try {
      if (email.isEmpty || password.isEmpty) {
        throw AuthException(
          message: 'Email and password cannot be empty',
          code: 'invalid-input',
        );
      }

      final UserCredential userCredential = await _firebaseAuth.signInWithEmailAndPassword(
        email: email.trim(),
        password: password,
      );

      // Проверить, существует ли профиль в Firestore
      final userDoc = await _firestore.collection('users').doc(userCredential.user!.uid).get();
      if (!userDoc.exists) {
        // Первый раз логинится → создаём профиль
        await _createUserProfile(
          uid: userCredential.user!.uid,
          email: email.trim(),
          displayName: userCredential.user!.displayName ?? 'User',
        );
      }

      return AuthUser.fromFirebaseUser(userCredential.user!);
    } on FirebaseAuthException catch (e) {
      throw AuthException.fromFirebaseAuth(e);
    }
  }

  // ========== SIGN IN WITH GOOGLE ==========

  Future<AuthUser> signInWithGoogle() async {
    try {
      // Подписываемся на Google аккаунт
      final GoogleSignInAccount? googleUser = await _googleSignIn.signIn();
      if (googleUser == null) {
        throw AuthException(
          message: 'Sign in cancelled',
          code: 'cancelled',
        );
      }

      // Получаем credentials
      final GoogleSignInAuthentication googleAuth = await googleUser.authentication;

      final credential = GoogleAuthProvider.credential(
        accessToken: googleAuth.accessToken,
        idToken: googleAuth.idToken,
      );

      // Подписываемся в Firebase
      final UserCredential userCredential = await _firebaseAuth.signInWithCredential(credential);

      // Создаём профиль если первый раз
      final userDoc = await _firestore.collection('users').doc(userCredential.user!.uid).get();
      if (!userDoc.exists) {
        await _createUserProfile(
          uid: userCredential.user!.uid,
          email: userCredential.user!.email ?? '',
          displayName: userCredential.user!.displayName ?? 'User',
          photoUrl: userCredential.user!.photoURL,
        );
      }

      return AuthUser.fromFirebaseUser(userCredential.user!);
    } on FirebaseAuthException catch (e) {
      throw AuthException.fromFirebaseAuth(e);
    } catch (e) {
      throw AuthException(
        message: 'Google sign-in failed: $e',
        code: 'google-sign-in-error',
      );
    }
  }

  // ========== SIGN OUT ==========

  Future<void> signOut() async {
    try {
      await _firebaseAuth.signOut();
      await _googleSignIn.signOut();
    } catch (e) {
      throw AuthException(
        message: 'Sign out failed: $e',
        code: 'sign-out-error',
      );
    }
  }

  // ========== RESET PASSWORD ==========

  Future<void> resetPassword({required String email}) async {
    try {
      await _firebaseAuth.sendPasswordResetEmail(email: email.trim());
    } on FirebaseAuthException catch (e) {
      throw AuthException.fromFirebaseAuth(e);
    }
  }

  // ========== EMAIL VERIFICATION ==========

  Future<void> sendEmailVerification() async {
    try {
      final user = _firebaseAuth.currentUser;
      if (user == null) {
        throw AuthException(
          message: 'No user signed in',
          code: 'no-user',
        );
      }
      await user.sendEmailVerification();
    } on FirebaseAuthException catch (e) {
      throw AuthException.fromFirebaseAuth(e);
    }
  }

  // ========== HELPER METHODS ==========

  /// Создание профиля пользователя в Firestore
  Future<void> _createUserProfile({
    required String uid,
    required String email,
    required String displayName,
    String? photoUrl,
  }) async {
    await _firestore.collection('users').doc(uid).set({
      'id': uid,
      'email': email,
      'displayName': displayName,
      'photoUrl': photoUrl,
      'role': 'customer',
      'createdAt': Timestamp.now(),
      'updatedAt': Timestamp.now(),
      'isActive': true,
    });
  }

  /// Обновление профиля
  Future<void> updateProfile({
    required String displayName,
    String? photoUrl,
  }) async {
    try {
      final user = _firebaseAuth.currentUser;
      if (user == null) {
        throw AuthException(
          message: 'No user signed in',
          code: 'no-user',
        );
      }

      // Обновить в Firebase Auth
      await user.updateDisplayName(displayName);
      if (photoUrl != null) {
        await user.updatePhotoURL(photoUrl);
      }

      // Обновить в Firestore
      await _firestore.collection('users').doc(user.uid).update({
        'displayName': displayName,
        'photoUrl': photoUrl,
        'updatedAt': Timestamp.now(),
      });
    } catch (e) {
      throw AuthException(
        message: 'Profile update failed: $e',
        code: 'profile-update-error',
      );
    }
  }

  /// Удаление аккаунта (необратимо!)
  Future<void> deleteAccount() async {
    try {
      final user = _firebaseAuth.currentUser;
      if (user == null) {
        throw AuthException(
          message: 'No user signed in',
          code: 'no-user',
        );
      }

      // Удалить профиль из Firestore
      await _firestore.collection('users').doc(user.uid).delete();

      // Удалить аккаунт
      await user.delete();
    } on FirebaseAuthException catch (e) {
      throw AuthException.fromFirebaseAuth(e);
    }
  }
}
