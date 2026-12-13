import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import {
  extractProductCodeFromQr,
  fetchProductByCode,
  loginStaff,
} from './utils/qrParser';
import {
  calculateMetalTotals,
  hasProductWithCode,
  hasProductWithId,
  removeProductById,
} from './utils/productList';
import {
  clearAuthSession,
  getAuthSession,
  saveAuthSession,
} from './utils/authStorage';
import ProductsScreen from './screens/ProductsScreen';

const API_URL = process.env.EXPO_PUBLIC_API_URL || '';

function formatWeight(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `${num.toFixed(3)} g` : `${value} g`;
}

function DetailRow({ label, value, capitalize = false }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, capitalize && styles.capitalize]}>{value}</Text>
    </View>
  );
}

function MetalSummaryBox({ title, grossWeight, netWeight, count }) {
  return (
    <View style={styles.metalBox}>
      <Text style={styles.metalBoxTitle}>
        {title} ({count})
      </Text>
      <View style={styles.metalStatRow}>
        <Text style={styles.metalStatLabel}>Gross</Text>
        <Text style={styles.metalStatValue}>{grossWeight} g</Text>
      </View>
      <View style={styles.metalStatRow}>
        <Text style={styles.metalStatLabel}>Net</Text>
        <Text style={styles.metalStatValue}>{netWeight} g</Text>
      </View>
    </View>
  );
}

function ProductCard({ product, onRemove }) {
  const statusText = String(product?.status || 'available').toLowerCase();
  const isAvailable = statusText === 'available';

  return (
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
      <DetailRow label="Gross Weight" value={formatWeight(product.grossWeight)} />
      <DetailRow label="Net Weight" value={formatWeight(product.netWeight)} />
      <DetailRow label="HUID" value={product.huid || 'Not provided'} />

      <Pressable
        style={styles.removeButton}
        onPress={() => onRemove(product.id)}
      >
        <Text style={styles.removeButtonText}>Remove</Text>
      </Pressable>
    </View>
  );
}

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authToken, setAuthToken] = useState(null);
  const [staffUsername, setStaffUsername] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('scan'); // 'scan' | 'products'
  const [isScanning, setIsScanning] = useState(true);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [products, setProducts] = useState([]);
  const [notice, setNotice] = useState(null);
  const isHandlingScanRef = useRef(false);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const session = await getAuthSession();
        if (active && session.token) {
          setAuthToken(session.token);
          setStaffUsername(session.username);
        }
      } finally {
        if (active) {
          setCheckingAuth(false);
        }
      }
    }
    loadSession();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = useCallback(async (expiredMessage = '') => {
    await clearAuthSession();
    isHandlingScanRef.current = false;
    setAuthToken(null);
    setStaffUsername('');
    setPasswordInput('');
    setProducts([]);
    setNotice(null);
    setLoadingProduct(false);
    setIsScanning(true);
    setActiveTab('scan');
    setLoginError(typeof expiredMessage === 'string' ? expiredMessage : '');
  }, []);

  async function handleLogin() {
    if (loggingIn) {
      return;
    }
    setLoginError('');
    setLoggingIn(true);
    try {
      const result = await loginStaff(usernameInput, passwordInput, API_URL);
      const savedUsername = result.staff?.username || usernameInput.trim();
      await saveAuthSession(result.token, savedUsername);
      setAuthToken(result.token);
      setStaffUsername(savedUsername);
      setPasswordInput('');
      isHandlingScanRef.current = false;
      setIsScanning(true);
      setActiveTab('scan');
      setNotice(null);
    } catch (error) {
      setLoginError(error.message || 'Could not log in.');
    } finally {
      setLoggingIn(false);
    }
  }

  function handleSelectTab(tab) {
    setActiveTab(tab);
    if (tab === 'scan' && isScanning) {
      isHandlingScanRef.current = false;
    }
  }

  const handleProductUpdatedFromManager = useCallback((updated) => {
    setProducts((prev) =>
      prev.map((item) =>
        Number(item.id) === Number(updated.id) ? updated : item
      )
    );
  }, []);

  function handleScanAgain() {
    isHandlingScanRef.current = false;
    setLoadingProduct(false);
    setNotice(null);
    setIsScanning(true);
  }

  function handleOpenList() {
    isHandlingScanRef.current = true;
    setNotice(null);
    setIsScanning(false);
  }

  function handleRemoveItem(productId) {
    setProducts((prev) => removeProductById(prev, productId));
    setNotice(null);
  }

  function handleClearList() {
    setProducts([]);
    setNotice(null);
  }

  async function handleBarcodeScanned({ data }) {
    if (isHandlingScanRef.current) {
      return;
    }
    isHandlingScanRef.current = true;
    setIsScanning(false);
    setNotice(null);

    const publicCode = extractProductCodeFromQr(data);
    if (!publicCode) {
      setNotice({
        type: 'error',
        text: 'Wrong QR code. Please scan a valid jewellery QR code.',
      });
      return;
    }

    if (hasProductWithCode(products, publicCode)) {
      setNotice({
        type: 'warning',
        text: 'This product is already in your list.',
      });
      return;
    }

    setLoadingProduct(true);
    try {
      const item = await fetchProductByCode(publicCode, API_URL, authToken);
      let wasDuplicate = false;
      setProducts((prev) => {
        if (hasProductWithCode(prev, item.publicCode) || hasProductWithId(prev, item.id)) {
          wasDuplicate = true;
          return prev;
        }
        return [item, ...prev];
      });
      setNotice(
        wasDuplicate
          ? { type: 'warning', text: 'This product is already in your list.' }
          : { type: 'success', text: `Added "${item.name}" to your list.` }
      );
    } catch (error) {
      if (error.isAuthError) {
        await handleLogout(error.message);
        return;
      }
      setNotice({
        type: 'error',
        text: error.message || 'Could not load product details.',
      });
    } finally {
      setLoadingProduct(false);
    }
  }

  if (checkingAuth) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <ActivityIndicator size="large" color="#8a6d3b" />
        <Text style={styles.helperText}>Checking login...</Text>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  if (!authToken) {
    return (
      <SafeAreaView style={styles.loginContainer}>
        <KeyboardAvoidingView
          style={styles.loginInner}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.card}>
            <Text style={styles.title}>Staff Login</Text>
            <Text style={styles.loginSubtitle}>
              Sign in with your staff account to manage and scan jewellery items.
            </Text>

            {loginError ? (
              <View style={[styles.noticeBox, styles.noticeError, styles.loginErrorBox]}>
                <Text style={styles.noticeTextError}>{loginError}</Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>Username</Text>
            <TextInput
              style={styles.input}
              value={usernameInput}
              onChangeText={setUsernameInput}
              placeholder="Enter username"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loggingIn}
            />

            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={styles.input}
              value={passwordInput}
              onChangeText={setPasswordInput}
              placeholder="Enter password"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loggingIn}
              onSubmitEditing={handleLogin}
            />

            <Pressable
              style={[styles.button, loggingIn && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loggingIn}
            >
              {loggingIn ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.buttonText}>Log in</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  const totals = calculateMetalTotals(products);
  const noticeStyles = {
    error: [styles.noticeBox, styles.noticeError],
    warning: [styles.noticeBox, styles.noticeWarning],
    success: [styles.noticeBox, styles.noticeSuccess],
  };
  const noticeTextStyles = {
    error: styles.noticeTextError,
    warning: styles.noticeTextWarning,
    success: styles.noticeTextSuccess,
  };

  function renderScannerTab() {
    if (!permission) {
      return (
        <View style={styles.centeredBody}>
          <ActivityIndicator size="large" color="#8a6d3b" />
          <Text style={styles.helperText}>Checking camera permission...</Text>
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View style={styles.centeredBody}>
          <View style={styles.card}>
            <Text style={styles.title}>Camera Access Needed</Text>
            <Text style={styles.message}>
              Please allow camera access so you can scan jewellery QR codes.
            </Text>
            <Pressable style={styles.button} onPress={requestPermission}>
              <Text style={styles.buttonText}>Allow Camera</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    if (isScanning) {
      return (
        <View style={styles.cameraWrap}>
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarcodeScanned}
          >
            <View style={styles.overlay}>
              <View style={styles.scanFrame} />
              <Text style={styles.scanHint}>Point your camera at a jewellery QR code</Text>
              {products.length > 0 && (
                <Pressable style={styles.viewListButton} onPress={handleOpenList}>
                  <Text style={styles.viewListButtonText}>
                    View Scanned List ({products.length})
                  </Text>
                </Pressable>
              )}
            </View>
          </CameraView>
        </View>
      );
    }

    if (loadingProduct) {
      return (
        <View style={styles.centeredBody}>
          <ActivityIndicator size="large" color="#8a6d3b" />
          <Text style={styles.helperText}>Loading product details...</Text>
        </View>
      );
    }

    return (
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {notice && (
          <View style={noticeStyles[notice.type]}>
            <Text style={noticeTextStyles[notice.type]}>{notice.text}</Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Weight Totals</Text>
          <View style={styles.totalsGrid}>
            <MetalSummaryBox
              title="Gold"
              count={totals.gold.count}
              grossWeight={totals.gold.grossWeight}
              netWeight={totals.gold.netWeight}
            />
            <MetalSummaryBox
              title="Silver"
              count={totals.silver.count}
              grossWeight={totals.silver.grossWeight}
              netWeight={totals.silver.netWeight}
            />
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Pressable style={[styles.button, styles.actionButton]} onPress={handleScanAgain}>
            <Text style={styles.buttonText}>Scan again</Text>
          </Pressable>
          {products.length > 0 && (
            <Pressable
              style={[styles.clearButton, styles.actionButton]}
              onPress={handleClearList}
            >
              <Text style={styles.clearButtonText}>Clear list</Text>
            </Pressable>
          )}
        </View>

        <Text style={styles.listHeading}>
          Scanned Products ({products.length})
        </Text>

        {products.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.emptyText}>
              No products in your list yet. Tap &quot;Scan again&quot; to scan a QR code.
            </Text>
          </View>
        ) : (
          products.map((item) => (
            <ProductCard
              key={String(item.id)}
              product={item}
              onRemove={handleRemoveItem}
            />
          ))
        )}
      </ScrollView>
    );
  }

  return (
    <SafeAreaView style={styles.resultContainer}>
      <View style={styles.topHeader}>
        <Text style={styles.staffBadgeText}>
          {staffUsername ? `Staff: ${staffUsername}` : 'Staff'}
        </Text>
        <Pressable
          style={styles.logoutOutlineButton}
          onPress={() => handleLogout()}
        >
          <Text style={styles.logoutOutlineText}>Log out</Text>
        </Pressable>
      </View>

      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabButton, activeTab === 'scan' && styles.tabButtonActive]}
          onPress={() => handleSelectTab('scan')}
        >
          <Text
            style={[
              styles.tabButtonText,
              activeTab === 'scan' && styles.tabButtonTextActive,
            ]}
          >
            Scan QR
          </Text>
        </Pressable>

        <Pressable
          style={[styles.tabButton, activeTab === 'products' && styles.tabButtonActive]}
          onPress={() => handleSelectTab('products')}
        >
          <Text
            style={[
              styles.tabButtonText,
              activeTab === 'products' && styles.tabButtonTextActive,
            ]}
          >
            Products
          </Text>
        </Pressable>
      </View>

      <View style={styles.contentArea}>
        {activeTab === 'scan' ? (
          renderScannerTab()
        ) : (
          <ProductsScreen
            apiUrl={API_URL}
            authToken={authToken}
            onAuthExpired={handleLogout}
            onProductUpdated={handleProductUpdatedFromManager}
          />
        )}
      </View>

      <StatusBar style="dark" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loginContainer: {
    flex: 1,
    backgroundColor: '#f6f4ef',
  },
  loginInner: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  loginSubtitle: {
    fontSize: 14,
    color: '#6b6257',
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 20,
  },
  loginErrorBox: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c2620',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd5c7',
    backgroundColor: '#faf8f3',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#2c2620',
    marginBottom: 14,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  cameraWrap: {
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
  viewListButton: {
    marginTop: 18,
    backgroundColor: '#8a6d3b',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  viewListButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  centeredContainer: {
    flex: 1,
    backgroundColor: '#f6f4ef',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  centeredBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  resultContainer: {
    flex: 1,
    backgroundColor: '#f6f4ef',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#ece6da',
  },
  staffBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c2620',
  },
  logoutOutlineButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d97b7b',
    backgroundColor: '#fdf6f6',
    alignItems: 'center',
  },
  logoutOutlineText: {
    color: '#a61b1b',
    fontSize: 13,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingBottom: 10,
    paddingTop: 8,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ece6da',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f6f4ef',
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: '#8a6d3b',
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4a4138',
  },
  tabButtonTextActive: {
    color: '#ffffff',
  },
  contentArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  noticeBox: {
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
  },
  noticeError: {
    backgroundColor: '#fde8e8',
    borderColor: '#f5bcbc',
  },
  noticeWarning: {
    backgroundColor: '#fef5e7',
    borderColor: '#f5d59c',
  },
  noticeSuccess: {
    backgroundColor: '#e6f4ea',
    borderColor: '#b7dfc2',
  },
  noticeTextError: {
    color: '#a61b1b',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  noticeTextWarning: {
    color: '#8a5a00',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  noticeTextSuccess: {
    color: '#1e6f3d',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#2c2620',
    marginBottom: 12,
  },
  totalsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  metalBox: {
    flex: 1,
    backgroundColor: '#faf8f3',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ece6da',
  },
  metalBoxTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2c2620',
    marginBottom: 8,
  },
  metalStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  metalStatLabel: {
    fontSize: 13,
    color: '#6b6257',
  },
  metalStatValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2c2620',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  listHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2c2620',
    marginTop: 4,
  },
  emptyText: {
    fontSize: 15,
    color: '#6b6257',
    textAlign: 'center',
    lineHeight: 22,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2c2620',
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
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee9df',
    marginBottom: 4,
  },
  productName: {
    flex: 1,
    fontSize: 19,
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
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f2eee6',
    gap: 12,
  },
  label: {
    fontSize: 14,
    color: '#6b6257',
  },
  value: {
    fontSize: 14,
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
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  clearButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d97b7b',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  clearButtonText: {
    color: '#a61b1b',
    fontSize: 16,
    fontWeight: '700',
  },
  removeButton: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4d5d5',
    backgroundColor: '#fdf6f6',
    alignItems: 'center',
  },
  removeButtonText: {
    color: '#a61b1b',
    fontSize: 14,
    fontWeight: '700',
  },
});
