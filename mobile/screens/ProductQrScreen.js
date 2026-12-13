import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getProductQrEndpoint } from '../utils/qrParser';

function formatWeight(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `${num.toFixed(3)} g` : `${value} g`;
}

export default function ProductQrScreen({
  product,
  apiUrl,
  authToken,
  onBack,
  onAuthExpired,
}) {
  const [qrUri, setQrUri] = useState('');
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    let active = true;

    async function loadQrImage() {
      setLoading(true);
      setErrorText('');
      try {
        const qrUrl = getProductQrEndpoint(product.id, apiUrl);
        const targetFile = new File(
          Paths.cache,
          `product-${product.id}-${product.publicCode || 'qr'}.png`
        );
        const downloaded = await File.downloadFileAsync(qrUrl, targetFile, {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
          idempotent: true,
        });
        if (active) {
          setQrUri(downloaded.uri);
        }
      } catch (error) {
        const msg = String(error?.message || '');
        if (msg.includes('401')) {
          onAuthExpired('Your login session expired. Please log in again.');
          return;
        }
        if (active) {
          setErrorText(
            'Could not load the QR code image. Check your Wi-Fi and server, then try again.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadQrImage();
    return () => {
      active = false;
    };
  }, [product.id, product.publicCode, apiUrl, authToken, onAuthExpired]);

  async function handleShareQr() {
    if (!qrUri || sharing) {
      return;
    }
    setErrorText('');
    setSharing(true);
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        setErrorText('Sharing is not available on this device.');
        return;
      }
      await Sharing.shareAsync(qrUri, {
        mimeType: 'image/png',
        dialogTitle: `Share QR for ${product.name}`,
      });
    } catch {
      setErrorText('Could not open the share menu.');
    } finally {
      setSharing(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{product.name}</Text>
        <Text style={styles.subtitle}>
          {String(product.metal || '').toUpperCase()} • {product.purity}
        </Text>
        <Text style={styles.weightsText}>
          Gross: {formatWeight(product.grossWeight)} | Net:{' '}
          {formatWeight(product.netWeight)}
        </Text>
        <Text style={styles.codeText}>Code: {product.publicCode}</Text>

        {errorText ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorText}</Text>
          </View>
        ) : null}

        <View style={styles.qrFrame}>
          {loading ? (
            <ActivityIndicator size="large" color="#8a6d3b" />
          ) : qrUri ? (
            <Image source={{ uri: qrUri }} style={styles.qrImage} resizeMode="contain" />
          ) : (
            <Text style={styles.noImageText}>QR image unavailable</Text>
          )}
        </View>

        <Text style={styles.hint}>
          Share or save this QR image to print it on your jewellery tag.
        </Text>

        <Pressable
          style={[
            styles.shareButton,
            (!qrUri || loading || sharing) && styles.disabled,
          ]}
          onPress={handleShareQr}
          disabled={!qrUri || loading || sharing}
        >
          <Text style={styles.shareButtonText}>
            {sharing ? 'Opening Share...' : 'Share / Print QR'}
          </Text>
        </Pressable>

        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>Back to Products</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: '#2c2620',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 15,
    fontWeight: '600',
    color: '#6b6257',
  },
  weightsText: {
    marginTop: 4,
    fontSize: 14,
    color: '#6b6257',
  },
  codeText: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '600',
    color: '#8a6d3b',
  },
  errorBox: {
    width: '100%',
    marginTop: 14,
    backgroundColor: '#fde8e8',
    borderColor: '#f5bcbc',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    color: '#a61b1b',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  qrFrame: {
    width: 240,
    height: 240,
    marginTop: 18,
    marginBottom: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ece6da',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
  },
  qrImage: {
    width: 210,
    height: 210,
  },
  noImageText: {
    color: '#6b6257',
    fontSize: 14,
  },
  hint: {
    fontSize: 13,
    color: '#6b6257',
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 19,
  },
  shareButton: {
    width: '100%',
    backgroundColor: '#8a6d3b',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  shareButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  backButton: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cfc5b4',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  backButtonText: {
    color: '#4a4138',
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});
