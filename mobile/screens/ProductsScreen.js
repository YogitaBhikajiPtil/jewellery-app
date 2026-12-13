import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { fetchAllProducts, markProductSold } from '../utils/qrParser';
import ProductFormScreen from './ProductFormScreen';
import ProductQrScreen from './ProductQrScreen';

function formatWeight(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `${num.toFixed(3)} g` : `${value} g`;
}

export default function ProductsScreen({
  apiUrl,
  authToken,
  onAuthExpired,
  onProductUpdated,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState('');
  const [successText, setSuccessText] = useState('');
  const [busySoldId, setBusySoldId] = useState(null);

  // Sub-screens: 'list' | 'add' | 'edit' | 'qr'
  const [subScreen, setSubScreen] = useState('list');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setErrorText('');
    try {
      const list = await fetchAllProducts(apiUrl, authToken);
      setProducts(list);
    } catch (error) {
      if (error.isAuthError) {
        onAuthExpired(error.message);
        return;
      }
      setErrorText(error.message || 'Could not load products.');
    } finally {
      setLoading(false);
    }
  }, [apiUrl, authToken, onAuthExpired]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  function handleSavedProduct(savedProduct, wasEditing) {
    setProducts((prev) => {
      if (wasEditing) {
        return prev.map((item) =>
          Number(item.id) === Number(savedProduct.id) ? savedProduct : item
        );
      }
      return [savedProduct, ...prev];
    });
    if (wasEditing && onProductUpdated) {
      onProductUpdated(savedProduct);
    }
    setSuccessText(
      wasEditing
        ? `Updated "${savedProduct.name}".`
        : `Added "${savedProduct.name}".`
    );
    setSelectedProduct(null);
    setSubScreen('list');
  }

  function confirmMarkSold(product) {
    Alert.alert(
      'Mark as Sold',
      `Mark "${product.name}" as sold?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Sold',
          style: 'destructive',
          onPress: () => handleMarkSold(product.id),
        },
      ]
    );
  }

  async function handleMarkSold(productId) {
    setErrorText('');
    setSuccessText('');
    setBusySoldId(productId);
    try {
      const updated = await markProductSold(productId, apiUrl, authToken);
      setProducts((prev) =>
        prev.map((item) =>
          Number(item.id) === Number(updated.id) ? updated : item
        )
      );
      if (onProductUpdated) {
        onProductUpdated(updated);
      }
      setSuccessText(`Marked "${updated.name}" as sold.`);
    } catch (error) {
      if (error.isAuthError) {
        onAuthExpired(error.message);
        return;
      }
      setErrorText(error.message || 'Could not mark product as sold.');
    } finally {
      setBusySoldId(null);
    }
  }

  if (subScreen === 'add') {
    return (
      <ProductFormScreen
        initialProduct={null}
        apiUrl={apiUrl}
        authToken={authToken}
        onSaved={handleSavedProduct}
        onCancel={() => {
          setSelectedProduct(null);
          setSubScreen('list');
        }}
        onAuthExpired={onAuthExpired}
      />
    );
  }

  if (subScreen === 'edit' && selectedProduct) {
    return (
      <ProductFormScreen
        initialProduct={selectedProduct}
        apiUrl={apiUrl}
        authToken={authToken}
        onSaved={handleSavedProduct}
        onCancel={() => {
          setSelectedProduct(null);
          setSubScreen('list');
        }}
        onAuthExpired={onAuthExpired}
      />
    );
  }

  if (subScreen === 'qr' && selectedProduct) {
    return (
      <ProductQrScreen
        product={selectedProduct}
        apiUrl={apiUrl}
        authToken={authToken}
        onBack={() => {
          setSelectedProduct(null);
          setSubScreen('list');
        }}
        onAuthExpired={onAuthExpired}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topActions}>
        <Pressable
          style={styles.addButton}
          onPress={() => {
            setSuccessText('');
            setErrorText('');
            setSelectedProduct(null);
            setSubScreen('add');
          }}
        >
          <Text style={styles.addButtonText}>+ Add Product</Text>
        </Pressable>

        <Pressable
          style={styles.refreshButton}
          onPress={() => {
            setSuccessText('');
            loadProducts();
          }}
          disabled={loading}
        >
          <Text style={styles.refreshButtonText}>Refresh</Text>
        </Pressable>
      </View>

      {successText ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{successText}</Text>
        </View>
      ) : null}

      {errorText ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#8a6d3b" />
          <Text style={styles.helperText}>Loading products...</Text>
        </View>
      ) : products.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyText}>
            No products yet. Tap &quot;+ Add Product&quot; to create one.
          </Text>
        </View>
      ) : (
        products.map((item) => {
          const statusText = String(item.status || 'available').toLowerCase();
          const isAvailable = statusText === 'available';
          const isMarkingSold = busySoldId === item.id;

          return (
            <View key={String(item.id)} style={styles.card}>
              <View style={styles.headerRow}>
                <View style={styles.titleCol}>
                  <Text style={styles.productName}>{item.name}</Text>
                  <Text style={styles.codeLabel}>Code: {item.publicCode}</Text>
                </View>
                <View
                  style={[
                    styles.badge,
                    isAvailable ? styles.badgeAvailable : styles.badgeSold,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      isAvailable
                        ? styles.badgeTextAvailable
                        : styles.badgeTextSold,
                    ]}
                  >
                    {statusText}
                  </Text>
                </View>
              </View>

              <Text style={styles.metaText}>
                Metal: <Text style={styles.boldCap}>{item.metal}</Text> | Purity:{' '}
                <Text style={styles.bold}>{item.purity}</Text>
              </Text>
              <Text style={styles.metaText}>
                Gross: <Text style={styles.bold}>{formatWeight(item.grossWeight)}</Text>{' '}
                | Net: <Text style={styles.bold}>{formatWeight(item.netWeight)}</Text>
              </Text>
              <Text style={styles.metaText}>
                HUID: <Text style={styles.bold}>{item.huid || 'Not provided'}</Text>
              </Text>

              <View style={styles.cardButtons}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => {
                    setSuccessText('');
                    setSelectedProduct(item);
                    setSubScreen('edit');
                  }}
                >
                  <Text style={styles.secondaryBtnText}>Edit</Text>
                </Pressable>

                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => {
                    setSuccessText('');
                    setSelectedProduct(item);
                    setSubScreen('qr');
                  }}
                >
                  <Text style={styles.secondaryBtnText}>Show QR</Text>
                </Pressable>

                {isAvailable && (
                  <Pressable
                    style={[styles.soldBtn, isMarkingSold && styles.disabled]}
                    onPress={() => confirmMarkSold(item)}
                    disabled={isMarkingSold}
                  >
                    <Text style={styles.soldBtnText}>
                      {isMarkingSold ? 'Saving...' : 'Mark Sold'}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  topActions: {
    flexDirection: 'row',
    gap: 10,
  },
  addButton: {
    flex: 1,
    backgroundColor: '#8a6d3b',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  refreshButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cfc5b4',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  refreshButtonText: {
    color: '#4a4138',
    fontSize: 14,
    fontWeight: '700',
  },
  successBox: {
    backgroundColor: '#e6f4ea',
    borderColor: '#b7dfc2',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  successText: {
    color: '#1e6f3d',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  errorBox: {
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
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  helperText: {
    marginTop: 10,
    color: '#6b6257',
    fontSize: 14,
  },
  emptyText: {
    color: '#6b6257',
    fontSize: 15,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  titleCol: {
    flex: 1,
  },
  productName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2c2620',
  },
  codeLabel: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '600',
    color: '#8a6d3b',
  },
  badge: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeAvailable: {
    backgroundColor: '#e6f4ea',
  },
  badgeSold: {
    backgroundColor: '#fde8e8',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  badgeTextAvailable: {
    color: '#1e6f3d',
  },
  badgeTextSold: {
    color: '#a61b1b',
  },
  metaText: {
    fontSize: 14,
    color: '#6b6257',
    marginTop: 3,
  },
  bold: {
    fontWeight: '600',
    color: '#2c2620',
  },
  boldCap: {
    fontWeight: '600',
    color: '#2c2620',
    textTransform: 'capitalize',
  },
  cardButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#faf8f3',
    borderWidth: 1,
    borderColor: '#d9d0c1',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#2c2620',
    fontSize: 13,
    fontWeight: '700',
  },
  soldBtn: {
    flex: 1,
    backgroundColor: '#fdf6f6',
    borderWidth: 1,
    borderColor: '#e4bcbc',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  soldBtnText: {
    color: '#a61b1b',
    fontSize: 13,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});
