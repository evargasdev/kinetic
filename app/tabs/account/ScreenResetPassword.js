import { useContext, useEffect, useRef, useState } from 'react';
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
import { recuperacion } from '../../supabaseClient';
import { mensajeDeError } from '../../utils/errores';

// Se abre con el enlace del correo. Trabaja en una sesión aparte: la de la app no cambia.
export default function ScreenResetPassword() {
  const { t } = useTranslation();
  // Ref para usar t() dentro del efecto sin relanzarlo (el código del enlace
  // solo puede canjearse una vez; repetir el efecto daría error).
  const tRef = useRef(t);
  tRef.current = t;
  
  const { user, enlaceClave, setEnlaceClave, logout } = useContext(AuthContext);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cuenta, setCuenta] = useState(null); // la del enlace
  const [fallo, setFallo] = useState(null);
  const sessionReady = Boolean(cuenta);

  useEffect(() => {
    let mounted = true;

    const prepareSession = async () => {
      try {
        const { data, error } = await recuperacion.auth.setSession(enlaceClave);
        if (error) throw error;
        if (mounted) setCuenta(data.user);
      } catch (error) {
        // En la pantalla y no en un Alert: al arrancar desde el enlace, Android puede perderlo
        if (mounted) setFallo(`${tRef.current('error_recovery_link')} ${mensajeDeError(error)}`);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    prepareSession();
    return () => { mounted = false; };
  }, [enlaceClave]);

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
      const { error } = await recuperacion.auth.updateUser({ password: newPassword });
      if (error) throw error;

      Alert.alert(t('success', 'Éxito'), t('success_password_updated', 'Tu contraseña fue actualizada. Ahora puedes iniciar sesión de nuevo.'));
      await recuperacion.auth.signOut().catch(() => {}); // cierra esa cuenta en todos los teléfonos
      if (user?.id === cuenta.id) await logout();
      setEnlaceClave(null);
    } catch (error) {
      Alert.alert(t('error', 'Error'), mensajeDeError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    await recuperacion.auth.signOut({ scope: 'local' }).catch(() => {});
    setEnlaceClave(null);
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
            <Text style={[styles.subtitle, fallo && styles.fallo]} accessibilityLiveRegion="polite">
              {fallo || (sessionReady
                ? t('reset_password_subtitle', { email: cuenta.email })
                : t('reset_password_validating'))}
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

              <TouchableOpacity accessibilityRole="button" onPress={handleCancel} style={styles.linkButton}>
                <Text style={styles.linkText}>{t('cancel')}</Text>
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
  fallo: { color: '#ff716c' },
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