import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking } from 'react-native';
import { DESCARGA, buscarVersion, posponerVersion } from '../utils/version';
import TarjetaAviso from './TarjetaAviso';

// Tarjeta que aparece solo si hay un APK más nuevo que el instalado
export default function AvisoVersion() {
  const { t } = useTranslation();
  const [version, setVersion] = useState(null);

  useEffect(() => {
    let montado = true;
    buscarVersion().then((nueva) => { if (montado) setVersion(nueva); });
    return () => { montado = false; };
  }, []);

  if (!version) return null;

  const descargar = () => Linking.openURL(DESCARGA).catch(() => Alert.alert(t('error'), t('update_open_error')));
  const posponer = () => {
    posponerVersion(version);
    setVersion(null);
  };

  return (
    <TarjetaAviso
      titulo={t('update_title')}
      texto={t('update_text', { version })}
      boton={t('update_download')}
      onPress={descargar}
      dejar={t('update_later')}
      onDejar={posponer}
    />
  );
}
