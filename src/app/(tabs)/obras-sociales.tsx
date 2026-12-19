import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, doc, getDocs, orderBy, query, setDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';

interface ObraSocial {
  id: string;
  nombre: string;
  nbu: number;
}

const formatPesos = (valor: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(valor);

export default function ObrasSocialesScreen() {
  const [items, setItems] = useState<ObraSocial[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editando, setEditando] = useState<ObraSocial | null>(null);
  const [nombre, setNombre] = useState('');
  const [nbuTexto, setNbuTexto] = useState('');

  const cargarObras = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'obrasSociales'), orderBy('nombre', 'asc'))
      );
      const data: ObraSocial[] = snap.docs.map((d) => ({
        id: d.id,
        nombre: String(d.data().nombre ?? d.id),
        nbu: Number(d.data().nbu ?? 0),
      }));
      setItems(data);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'No se pudieron cargar las obras sociales.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarObras();
  }, []);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return items;
    return items.filter((o) => o.nombre.toLowerCase().includes(q));
  }, [busqueda, items]);

  const abrirNueva = () => {
    setEditando(null);
    setNombre('');
    setNbuTexto('');
    setModalVisible(true);
  };

  const abrirEditar = (item: ObraSocial) => {
    setEditando(item);
    setNombre(item.nombre);
    setNbuTexto(String(item.nbu).replace('.', ','));
    setModalVisible(true);
  };

  const guardarObra = async () => {
    const nomLimpio = nombre.trim();
    const nbuNum = Number(nbuTexto.replace(',', '.').trim());

    if (!nomLimpio || Number.isNaN(nbuNum) || nbuNum <= 0) {
      Alert.alert('Datos inválidos', 'Completá el nombre y un NBU mayor a 0.');
      return;
    }

    setGuardando(true);
    try {
      const docId = editando ? editando.id : nomLimpio.replace(/\//g, '-').trim();
      await setDoc(doc(db, 'obrasSociales', docId), {
        nombre: nomLimpio,
        nbu: nbuNum,
      });
      setModalVisible(false);
      await cargarObras();
      Alert.alert('Listo', editando ? 'NBU actualizado.' : 'Obra social agregada.');
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'No se pudo guardar en Firestore.');
    } finally {
      setGuardando(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar obra social..."
          value={busqueda}
          onChangeText={setBusqueda}
        />
        <TouchableOpacity style={styles.newBtn} onPress={abrirNueva}>
          <Text style={styles.newBtnText}>+ Nueva</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filtradas}
        keyExtractor={(item) => item.id}
        style={{ marginTop: 8 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.row} onPress={() => abrirEditar(item)}>
            <Text style={styles.nombre}>{item.nombre}</Text>
            <Text style={styles.nbu}>{formatPesos(item.nbu)}</Text>
          </TouchableOpacity>
        )}
      />

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>
              {editando ? 'Actualizar NBU' : 'Nueva Obra Social'}
            </Text>

            <Text style={styles.label}>NOMBRE</Text>
            <TextInput
              style={styles.input}
              value={nombre}
              onChangeText={setNombre}
              editable={!editando}
              placeholder="Ej: OSDE"
            />

            <Text style={styles.label}>NBU ($)</Text>
            <TextInput
              style={styles.input}
              value={nbuTexto}
              onChangeText={setNbuTexto}
              keyboardType="decimal-pad"
              placeholder="Ej: 1450"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={guardarObra}
                disabled={guardando}
              >
                <Text style={styles.saveText}>
                  {guardando ? 'Guardando...' : 'Guardar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9', padding: 10 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  topBar: { flexDirection: 'row', gap: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  newBtn: {
    backgroundColor: '#1d4ed8',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  newBtnText: { color: '#fff', fontWeight: '700' },
  row: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 8,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nombre: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  nbu: { fontSize: 15, fontWeight: '700', color: '#1d4ed8' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 16,
  },
  modal: { backgroundColor: '#fff', borderRadius: 12, padding: 16 },
  modalTitle: { fontSize: 17, fontWeight: '700', marginBottom: 12 },
  label: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, backgroundColor: '#e2e8f0' },
  cancelText: { fontWeight: '700', color: '#0f172a' },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: '#1d4ed8' },
  saveText: { fontWeight: '700', color: '#fff' },
});