import { useRoute } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { TextInput } from 'react-native-paper';

import { AuthContext } from '../../context/AuthContext';
import { supabase } from '../../subapaseClient';
import { mensajeDeError } from '../../utils/errores';

const parseParamsFromUrl = async () => {
  const url = await Linking.getInitialURL();
  if (!url) return {};
  const parsed = Linking.parse(url);
  return { ...parsed.queryParams };
};

export default function ScreenResetPassword() {
  const route = useRoute();
  
  const { t } = useTranslation();
  // Ref para usar t() dentro del efecto sin relanzarlo (el código del enlace
  // solo puede canjearse una vez; repetir el efecto daría error).
  const tRef = useRef(t);
  tRef.current = t;
  
  const { setNeedsPasswordReset, logout } = useContext(AuthContext);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  const params = useMemo(() => route.params || {}, [route.params]);

  useEffect(() => {
    let mounted = true;

    const prepareSession = async () => {
      try {
        // El idioma ya se detecta en i18n.js; no se fuerza aquí para respetar
        // el idioma que el usuario haya elegido en su perfil.
        const mergedParams = { ...(await parseParamsFromUrl()), ...params };
        const accessToken = mergedParams.access_token || mergedParams.accessToken;
        const refreshToken = mergedParams.refresh_token || mergedParams.refreshToken;
        const code = mergedParams.code;

        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
        } else if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }

        if (mounted) setSessionReady(true);
      } catch (error) {
        if (mounted) {
          Alert.alert(tRef.current('error', 'Error'), `${tRef.current('error_recovery_link')}\n\n${mensajeDeError(error)}`);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    prepareSession();
    return () => { mounted = false; };
  }, [params]);

  const handleUpdatePassword = async () => {
    if (newPassword.length < 6) {
      Alert.alert(t('error', 'Error'), t('error_password_length', 'La contraseña debe tener al menos 6 caracteres.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(t('error', 'Error'), t('error_password_match', 'Las contraseñas no coinciden.'));
      return;
    }

    try {
      setSubmitting(true);
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      Alert.alert(t('success', 'Éxito'), t('success_password_updated', 'Tu contraseña fue actualizada. Ahora puedes iniciar sesión de nuevo.'));
      await logout();
      setNeedsPasswordReset(false);
    } catch (error) {
      Alert.alert(t('error', 'Error'), mensajeDeError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelAndLogout = async () => {
    await logout();
    setNeedsPasswordReset(false);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
        <ScrollView keyboardShouldPersistTaps="handled" 
          contentContainerStyle={styles.scrollContainer} 
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.innerContainer}>
            <Text style={styles.brand}>K I N E T I C</Text>
            <Text style={styles.title}>{t('reset_password_title', 'Restablecer contraseña')}</Text>
            <Text style={styles.subtitle}>
              {sessionReady
                ? t('reset_password_subtitle', 'Escribe la nueva contraseña de tu cuenta.')
                : t('reset_password_validating', 'Estamos validando tu enlace de recuperación...')}
            </Text>

            <View style={styles.card}>
              <TextInput
                accessibilityLabel={t('reset_password_new', 'Nueva contraseña')}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                style={styles.input}
                mode="flat"
                placeholder={t('reset_password_new', 'Nueva contraseña')}
                placeholderTextColor="#aaabad"
                textColor="#fff"
                activeUnderlineColor="#88adff"
                underlineColor="#2d3135"
                disabled={!sessionReady || loading}
              />
              <TextInput
                accessibilityLabel={t('reset_password_confirm', 'Confirmar contraseña')}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                style={styles.input}
                mode="flat"
                placeholder={t('reset_password_confirm', 'Confirmar contraseña')}
                placeholderTextColor="#aaabad"
                textColor="#fff"
                activeUnderlineColor="#88adff"
                underlineColor="#2d3135"
                disabled={!sessionReady || loading}
              />

              <TouchableOpacity
                accessibilityRole="button"
                onPress={handleUpdatePassword}
                disabled={!sessionReady || submitting || loading}
                style={[styles.button, (!sessionReady || submitting || loading) && styles.buttonDisabled]}
              >
                <Text style={styles.buttonText}>
                  {submitting ? t('saving', 'GUARDANDO...') : t('update_password', 'ACTUALIZAR CONTRASEÑA')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity accessibilityRole="button" onPress={handleCancelAndLogout} style={styles.linkButton}>
                <Text style={styles.linkText}>{t('cancel_and_logout', 'Cancelar y volver al Login')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0e10',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  innerContainer: {
    padding: 24,
  },
  brand: {
    color: '#fff',
    fontSize: 28,
    textAlign: 'center',
    marginBottom: 10,
    fontFamily: 'Lexend_800ExtraBold',
    letterSpacing: 2,
  },
  title: {
    color: '#fff',
    fontSize: 22,
    textAlign: 'center',
    marginBottom: 8,
    fontFamily: 'Lexend_700Bold',
  },
  subtitle: {
    color: '#aaabad',
    textAlign: 'center',
    marginBottom: 24,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#171a1c',
    borderRadius: 14,
    padding: 20,
    gap: 14,
  },
  input: {
    backgroundColor: '#232629',
    color: '#fff',
    borderRadius: 10,
  },
  button: {
    backgroundColor: '#88adff',
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#0c0e10',
    textAlign: 'center',
    fontFamily: 'Lexend_800ExtraBold',
    letterSpacing: 1,
  },
  linkButton: {
    alignSelf: 'center',
    marginTop: 6,
  },
  linkText: {
    color: '#ff716c',
    fontFamily: 'Manrope_600SemiBold',
  },
});