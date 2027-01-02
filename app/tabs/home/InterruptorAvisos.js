import * as Notifications from 'expo-notifications';
import { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { Switch } from 'react-native-paper';

import { AuthContext, registrarAvisos } from '../../context/AuthContext';
import { supabase } from '../../supabaseClient';
import { errorApp, mensajeDeError } from '../../utils/errores';

// Encendido solo si el teléfono da permiso y la cuenta quiere avisos.
// Apagarlo no quita el permiso: la cuenta deja de recibirlos.
export default function InterruptorAvisos() {
  const { t } = useTranslation();
  const { user, updateUser } = useContext(AuthContext);
  const [permiso, setPermiso] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const quiere = user?.profile?.notificaciones !== false;

  useEffect(() => {
    let montado = true;
    Notifications.getPermissionsAsync().then(({ status }) => { if (montado) setPermiso(status === 'granted'); });
    return () => { montado = false; };
  }, []);

  const guardar = async (notificaciones) => {
    const { data, error } = await supabase.from('usuarios').update({ notificaciones }).eq('usuario_id', user.id).select('usuario_id').maybeSingle();
    if (error) throw error;
    if (!data) throw errorApp('err_forbidden');
    updateUser({ profile: { notificaciones } });
  };

  const cambiar = async (encender) => {
    setGuardando(true);
    try {
      if (encender && !permiso) {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(t('permission_denied'), t('enable_notifications_settings'));
          return;
        }
        await registrarAvisos(user.id); // sin permiso no se pudo registrar al entrar
        setPermiso(true);
      }
      if (encender !== quiere) await guardar(encender);
    } catch (error) {
      Alert.alert(t('error'), `${t('notifications_save_error')}\n\n${mensajeDeError(error)}`);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Switch
      accessibilityLabel={t('push_notifications')}
      value={permiso && quiere}
      disabled={guardando}
      onValueChange={cambiar}
      theme={{ colors: { primary: '#88adff' } }}
    />
  );
}
