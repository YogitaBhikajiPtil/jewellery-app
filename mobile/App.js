import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { extractProductIdFromQr, fetchProductById } from './utils/qrParser';

const API_URL = process.env.EXPO_PUBLIC_API_URL || '';

function DetailRow({ label, value, capitalize = false }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, capitalize && styles.capitalize]}>{value}</Text>
    </View>
  );
}

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const isHandlingScanRef = useRef(false);

  function handleScanAgain() {
    isHandlingScanRef.current = false;
    setScanned(false);
    setLoading(false);
    setProduct(null);
    setErrorMessage('');
  }

  async function handleBarcodeScanned({ data }) {
    if (isHandlingScanRef.current) {
      return;
    }
    isHandlingScanRef.current = true;
    setScanned(true);
    setErrorMessage('');
    setProduct(null);

    const productId = extractProductIdFromQr(data);
    if (!productId) {
      setErrorMessage('Wrong QR code. Please scan a valid jewellery QR code.');
      return;
    }

    setLoading(true);
    try {
      const item = await fetchProductById(productId, API_URL);
      setProduct(item);
    } catch (error) {
      setErrorMessage(error.message || 'Could not load product details.');
    } finally {
      setLoading(false);
    }
  }

  if (!permission) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <ActivityIndicator size="large" color="#8a6d3b" />
        <Text style={styles.helperText}>Checking camera permission...</Text>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <View style={styles.card}>
          <Text style={styles.title}>Camera Access Needed</Text>
          <Text style={styles.message}>
            Please allow camera access so you can scan jewellery QR codes.
          </Text>
          <Pressable style={styles.button} onPress={requestPermission}>
            <Text style={styles.buttonText}>Allow Camera</Text>
          </Pressable>
        </View>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  if (!scanned) {
    return (
      <SafeAreaView style={styles.cameraContainer}>
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={handleBarcodeScanned}
        >
          <View style={styles.overlay}>
            <View style={styles.scanFrame} />
            <Text style={styles.scanHint}>Point your camera at a jewellery QR code</Text>
          </View>
        </CameraView>
        <StatusBar style="light" />
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <ActivityIndicator size="large" color="#8a6d3b" />
        <Text style={styles.helperText}>Loading product details...</Text>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  if (errorMessage) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <View style={styles.card}>
          <Text style={styles.errorTitle}>Scan Problem</Text>
          <Text style={styles.message}>{errorMessage}</Text>
          <Pressable style={styles.button} onPress={handleScanAgain}>
            <Text style={styles.buttonText}>Scan again</Text>
          </Pressable>
        </View>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  const statusText = String(product?.status || 'available').toLowerCase();
  const isAvailable = statusText === 'available';

  return (
    <SafeAreaView style={styles.resultContainer}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <View style={styles.productHeader}>
            <Text style={styles.productName}>{product.name}</Text>
            <View
              style={[
                styles.badge,
                isAvailable ? styles.badgeAvailable : styles.badgeSold,
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  isAvailable ? styles.badgeTextAvailable : styles.badgeTextSold,
                ]}
              >
                {statusText}
              </Text>
            </View>
          </View>

          <DetailRow label="Metal" value={product.metal} capitalize />
          <DetailRow label="Purity" value={product.purity} />
          <DetailRow label="Gross Weight" value={`${product.grossWeight} g`} />
          <DetailRow label="Net Weight" value={`${product.netWeight} g`} />
          <DetailRow label="HUID" value={product.huid || 'Not provided'} />
        </View>

        <Pressable style={styles.button} onPress={handleScanAgain}>
          <Text style={styles.buttonText}>Scan again</Text>
        </Pressable>
      </ScrollView>
      <StatusBar style="dark" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    padding: 24,
  },
  scanFrame: {
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: '#ffffff',
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  scanHint: {
    marginTop: 24,
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  centeredContainer: {
    flex: 1,
    backgroundColor: '#f6f4ef',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  resultContainer: {
    flex: 1,
    backgroundColor: '#f6f4ef',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 16,
  },
  card: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2c2620',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#a61b1b',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    color: '#6b6257',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 18,
  },
  helperText: {
    marginTop: 12,
    fontSize: 15,
    color: '#6b6257',
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#eee9df',
    marginBottom: 4,
  },
  productName: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    color: '#2c2620',
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeAvailable: {
    backgroundColor: '#e6f4ea',
  },
  badgeSold: {
    backgroundColor: '#fde8e8',
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  badgeTextAvailable: {
    color: '#1e6f3d',
  },
  badgeTextSold: {
    color: '#a61b1b',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f2eee6',
    gap: 12,
  },
  label: {
    fontSize: 15,
    color: '#6b6257',
  },
  value: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2c2620',
    textAlign: 'right',
    flexShrink: 1,
  },
  capitalize: {
    textTransform: 'capitalize',
  },
  button: {
    backgroundColor: '#8a6d3b',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
