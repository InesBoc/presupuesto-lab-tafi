import React, { type ComponentRef, useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { LAB_CONFIG } from '../../config/labConfig';

interface ObraSocial {
  id: string;
  nombre: string;
  nbu: number;
}

interface Analisis {
  id: string;
  codigo: string;
  nombre: string;
  nbu: number;
}

interface FilaPresupuesto {
  uid: string;
  codigo: string;
  nombre: string;
  nbu: number;
  cantidad: number;
}

const formatPesos = (valor: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(valor);

const redondearCentenas = (valor: number) => Math.round(valor / 100) * 100;

const formatPesosCentenas = (valor: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(redondearCentenas(valor));

export default function FacturacionScreen() {
  const codigoInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [obrasSociales, setObrasSociales] = useState<ObraSocial[]>([]);
  const [obraSeleccionada, setObraSeleccionada] = useState<ObraSocial | null>(null);
  const [analisisList, setAnalisisList] = useState<Analisis[]>([]);

  const [codigoInput, setCodigoInput] = useState('');
  const [filas, setFilas] = useState<FilaPresupuesto[]>([]);

  const [loading, setLoading] = useState(true);
  const [modalObraVisible, setModalObraVisible] = useState(false);
  const [busquedaObra, setBusquedaObra] = useState('');

  const enfocarCodigoInput = useCallback(() => {
    requestAnimationFrame(() => {
      codigoInputRef.current?.focus();
    });
  }, []);

  const cargarCatalogos = useCallback(async () => {
    setLoading(true);
    try {
      const [osSnap, anSnap] = await Promise.all([
        getDocs(query(collection(db, 'obrasSociales'), orderBy('nombre', 'asc'))),
        getDocs(collection(db, 'analisis')),
      ]);

      const osData: ObraSocial[] = osSnap.docs.map((d) => ({
        id: d.id,
        nombre: String(d.data().nombre ?? d.id).trim(),
        nbu: Number(d.data().nbu ?? 0),
      }));

      const anData: Analisis[] = anSnap.docs
        .map((d) => ({
          id: d.id,
          codigo: String(d.data().codigo ?? d.id).trim(),
          nombre: String(d.data().nombre ?? '').trim(),
          nbu: Number(d.data().nbu ?? 0),
        }))
        .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es'));

      setObrasSociales(osData);
      setAnalisisList(anData);

      setObraSeleccionada((prev) => {
        if (prev) {
          const actualizada = osData.find((o) => o.id === prev.id);
          if (actualizada) return actualizada;
        }
        return (
          osData.find((o) => o.nombre.toUpperCase().includes('PARTICULAR')) ??
          osData[0] ??
          null
        );
      });
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'No se pudieron cargar los datos de Firestore.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargarCatalogos();
    }, [cargarCatalogos])
  );

  const sugerencias = useMemo(() => {
    const q = codigoInput.trim().toLowerCase();
    if (!q) return [];
    return analisisList
      .filter(
        (a) =>
          a.codigo.toLowerCase().includes(q) || a.nombre.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [codigoInput, analisisList]);

  const agregarAnalisis = (item: Analisis) => {
    setFilas((prev) => {
      const existente = prev.find((f) => f.codigo === item.codigo);
      if (existente) {
        return prev.map((f) =>
          f.codigo === item.codigo ? { ...f, cantidad: f.cantidad + 1 } : f
        );
      }
      return [
        ...prev,
        {
          uid: `${item.id}-${Date.now()}`,
          codigo: item.codigo,
          nombre: item.nombre,
          nbu: item.nbu,
          cantidad: 1,
        },
      ];
    });
    setCodigoInput('');
    enfocarCodigoInput();
  };

  const agregarPorCodigoExacto = () => {
    const limpio = codigoInput.trim().toLowerCase();
    if (!limpio) {
      enfocarCodigoInput();
      return;
    }

    if (analisisList.length === 0) {
      Alert.alert(
        'Sin determinaciones',
        'No hay análisis cargados en Firestore todavía. Agregá uno en la pestaña Análisis.'
      );
      return;
    }

    const match = analisisList.find((a) => a.codigo.toLowerCase() === limpio);
    if (!match) {
      Alert.alert('No encontrado', `No existe un análisis con código "${codigoInput.trim()}".`);
      enfocarCodigoInput();
      return;
    }
    agregarAnalisis(match);
  };

  const cambiarCantidad = (uid: string, delta: number) => {
    setFilas((prev) =>
      prev
        .map((f) => (f.uid === uid ? { ...f, cantidad: f.cantidad + delta } : f))
        .filter((f) => f.cantidad > 0)
    );
  };

  const limpiarPresupuesto = () => {
    setFilas([]);
    enfocarCodigoInput();
  };

  const compartirPorWhatsApp = async () => {
    if (filas.length === 0) {
      Alert.alert('Sin análisis', 'Agregá al menos un análisis para compartir.');
      return;
    }

    const listaAnalisis = filas
      .map((f) => `• ${f.nombre.replace(/\s+/g, ' ').trim()}`)
      .join('\n');

    const mensaje = [
      `*${LAB_CONFIG.nombre}*`,
      LAB_CONFIG.subtitulo,
      '',
      listaAnalisis,
      '',
      `*TOTAL: ${formatPesosCentenas(totalPresupuesto)}*`,
    ].join('\n');

    try {
      await Share.share({ message: mensaje });
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'No se pudo abrir el menú para compartir.');
    }
  };

  const valorNbu = obraSeleccionada?.nbu ?? 0;

  const totalPresupuesto = useMemo(
    () => filas.reduce((acc, f) => acc + f.nbu * valorNbu * f.cantidad, 0),
    [filas, valorNbu]
  );

  const obrasFiltradas = useMemo(() => {
    const q = busquedaObra.trim().toLowerCase();
    if (!q) return obrasSociales;
    return obrasSociales.filter((o) => o.nombre.toLowerCase().includes(q));
  }, [busquedaObra, obrasSociales]);

  if (loading && obrasSociales.length === 0 && analisisList.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Cabecera Obra Social */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.label}>OBRA SOCIAL</Text>
        </View>

        <TouchableOpacity
          style={styles.selector}
          onPress={() => setModalObraVisible(true)}
        >
          <Text style={styles.selectorText} numberOfLines={1}>
            {obraSeleccionada ? obraSeleccionada.nombre : 'Seleccionar obra social'}
          </Text>
          <Text style={styles.nbuBadge}>
            NBU: {obraSeleccionada ? formatPesos(obraSeleccionada.nbu) : '$ 0,00'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Carga por código */}
      <View style={styles.card}>
        <Text style={styles.label}>CÓDIGO O DETERMINACIÓN</Text>
        <View style={styles.inputRow}>
          <TextInput
            ref={codigoInputRef}
            style={styles.input}
            placeholder="Ej: 661130 o nombre..."
            value={codigoInput}
            onChangeText={setCodigoInput}
            onSubmitEditing={agregarPorCodigoExacto}
            blurOnSubmit={false}
            returnKeyType="done"
          />
          <TouchableOpacity style={styles.addBtn} onPress={agregarPorCodigoExacto}>
            <Text style={styles.addBtnText}>Agregar</Text>
          </TouchableOpacity>
        </View>

        {analisisList.length === 0 && (
          <Text style={styles.emptyCatalogText}>
            No hay determinaciones cargadas en Firestore todavía.
          </Text>
        )}

        {sugerencias.length > 0 && (
          <View style={styles.suggestions}>
            {sugerencias.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.suggestionItem}
                onPress={() => agregarAnalisis(item)}
              >
                <Text style={styles.suggestionCode}>{item.codigo}</Text>
                <Text style={styles.suggestionName} numberOfLines={1}>
                  {item.nombre}
                </Text>
                <Text style={styles.suggestionNbu}>{item.nbu} NBU</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Grilla de presupuesto */}
      <FlatList
        data={filas}
        keyExtractor={(item) => item.uid}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 110 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              Agregá códigos de análisis para armar el presupuesto.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const subtotal = item.nbu * valorNbu * item.cantidad;
          return (
            <View style={styles.filaCard}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.filaCodigo}>
                  {item.codigo} · {item.nbu} NBU
                </Text>
                <Text style={styles.filaNombre}>{item.nombre}</Text>
                <Text style={styles.filaSubtotal}>{formatPesos(subtotal)}</Text>
              </View>
              <View style={styles.qtyControls}>
                <TouchableOpacity
                  style={styles.qtyBtn}
                  onPress={() => cambiarCantidad(item.uid, -1)}
                >
                  <Text style={styles.qtyText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.qtyValue}>{item.cantidad}</Text>
                <TouchableOpacity
                  style={styles.qtyBtn}
                  onPress={() => cambiarCantidad(item.uid, 1)}
                >
                  <Text style={styles.qtyText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Barra inferior flotante */}
      <View style={styles.totalBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.totalLabel}>
            TOTAL ({filas.length} {filas.length === 1 ? 'práctica' : 'prácticas'})
          </Text>
          <Text style={styles.totalValue}>{formatPesos(totalPresupuesto)}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={styles.shareBtn} onPress={compartirPorWhatsApp}>
            <Text style={styles.shareBtnText}>WhatsApp</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.clearBtn} onPress={limpiarPresupuesto}>
            <Text style={styles.clearBtnText}>Limpiar</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Modal selector Obra Social */}
      <Modal visible={modalObraVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Seleccionar Obra Social</Text>
            <TextInput
              style={styles.modalSearch}
              placeholder="Buscar obra social..."
              value={busquedaObra}
              onChangeText={setBusquedaObra}
            />
            <FlatList
              data={obrasFiltradas}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 340 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.obraItem}
                  onPress={() => {
                    setObraSeleccionada(item);
                    setModalObraVisible(false);
                    setBusquedaObra('');
                    enfocarCodigoInput();
                  }}
                >
                  <Text style={styles.obraNombre}>{item.nombre}</Text>
                  <Text style={styles.obraNbu}>{formatPesos(item.nbu)}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity
              style={styles.closeModalBtn}
              onPress={() => setModalObraVisible(false)}
            >
              <Text style={styles.closeModalText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9', padding: 10 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    elevation: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: { fontSize: 11, fontWeight: '700', color: '#475569' },
  selector: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  selectorText: { fontSize: 15, fontWeight: '600', color: '#0f172a', flex: 1 },
  nbuBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1d4ed8',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
  },
  addBtn: {
    backgroundColor: '#1d4ed8',
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  addBtnText: { color: '#fff', fontWeight: '700' },
  emptyCatalogText: {
    fontSize: 12,
    color: '#b45309',
    marginTop: 6,
  },
  suggestions: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 8,
  },
  suggestionCode: { fontWeight: '700', color: '#1d4ed8', fontSize: 13 },
  suggestionName: { flex: 1, fontSize: 13, color: '#0f172a' },
  suggestionNbu: { fontSize: 12, color: '#475569', fontWeight: '600' },
  emptyBox: { padding: 28, alignItems: 'center' },
  emptyText: { color: '#64748b', textAlign: 'center' },
  filaCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  filaCodigo: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  filaNombre: { fontSize: 14, fontWeight: '600', color: '#0f172a', marginTop: 2 },
  filaSubtotal: { fontSize: 14, fontWeight: '700', color: '#1d4ed8', marginTop: 4 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyText: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  qtyValue: { fontSize: 15, fontWeight: '700', minWidth: 20, textAlign: 'center' },
  totalBar: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  totalLabel: { color: '#94a3b8', fontSize: 11, fontWeight: '700' },
  totalValue: { color: '#fff', fontSize: 20, fontWeight: '800' },
  shareBtn: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    justifyContent: 'center',
  },
  shareBtnText: { color: '#fff', fontWeight: '700' },
  clearBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    justifyContent: 'center',
  },
  clearBtnText: { color: '#fff', fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: '80%',
  },
  modalTitle: { fontSize: 17, fontWeight: '700', marginBottom: 10 },
  modalSearch: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  obraItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  obraNombre: { fontSize: 15, color: '#0f172a', flex: 1, paddingRight: 8 },
  obraNbu: { fontSize: 14, fontWeight: '700', color: '#1d4ed8' },
  closeModalBtn: {
    marginTop: 12,
    backgroundColor: '#0f172a',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeModalText: { color: '#fff', fontWeight: '700' },
});