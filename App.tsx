import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  ImageSourcePropType,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';

// 1. TIPOS DE DATOS
// Respaldo local activo: por si se cae la red y llega una horda al carrito

type RolUsuario = 'alumno' | 'empleado';
type CategoriaProducto = 'Comida' | 'Bebidas' | 'Snacks';
type EstadoPedido = 'Listo' | 'Entregado' | 'No recogido' | 'No entregado';

interface Producto {
  id: string;
  nombre: string;
  precio: number;
  categoria: CategoriaProducto;
  stock: number;
  vendidos: number;
  recomendado?: boolean;
  archivoImagen: string;
}

interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

interface Pedido {
  id: string;
  folio: string;
  codigoQR: string;
  alumno: string;
  matricula: string;
  fecha: string;
  estado: EstadoPedido;
  items: { nombre: string; cantidad: number; precioUnitario: number }[];
  total: number;
}

// 2. IMÁGENES LOCALES PNG 

const IMAGENES_REGISTRADAS: Record<string, ImageSourcePropType | undefined> = {
  'mollete.png': require('./Imagenes 3/mollete.png'),
  'chilaquilesver.png': require('./Imagenes 3/chilaquilesver.png'),
  'torta.png': require('./Imagenes 3/torta.png'),
  'burritofri.png': require('./Imagenes 3/burritofri.png'),
  'sandwich.png': require('./Imagenes 3/sandwich.png'),
  'quesadilla.png': require('./Imagenes 3/quesadilla.png'),
  'chilaquilesroj.png': require('./Imagenes 3/chilaquilesroj.png'),
  'jugonar.png': require('./Imagenes 3/jugonar.png'),
  'agua.png': require('./Imagenes 3/agua.png'),
  'aguabot.png': require('./Imagenes 3/aguabot.png'),
  'aguahor.png': require('./Imagenes 3/aguahor.png'),
  'aguajam.png': require('./Imagenes 3/aguajam.png'),
  'jugoman.png': require('./Imagenes 3/jugoman.png'),
  'papas.png': require('./Imagenes 3/papas.png'),
  'vaso.png': require('./Imagenes 3/vaso.png'),
  'barra.png': require('./Imagenes 3/barra.png'),
  'cacahuates.png': require('./Imagenes 3/cacahuates.png'),
  'cacahuatesenchi.png': require('./Imagenes 3/cacahuatesenchi.png'),
  'galletas.png': require('./Imagenes 3/galletas.png'),
  'yogurt.png': require('./Imagenes 3/yogurt.png'),
};


const ARCHIVOS_DISPONIBLES = Object.keys(IMAGENES_REGISTRADAS);

function ImagenProducto({
  archivo,
  size = 64,
}: {
  archivo: string;
  size?: number;
}) {
  const [fallo, setFallo] = useState(false);
  const fuente = IMAGENES_REGISTRADAS[archivo];

  if (!fuente || fallo) {
    return (
      <View style={[styles.sinImagenBox, { width: size, height: size }]}>
        <Text style={styles.sinImagenTitulo}>Sin imagen</Text>
        <Text style={styles.sinImagenSub} numberOfLines={1}>
          {archivo}
        </Text>
      </View>
    );
  }

  return (
    <Image
      source={fuente}
      style={{ width: size, height: size, borderRadius: 10, backgroundColor: '#F1F5F9' }}
      onError={() => setFallo(true)}
    />
  );
}

// 3. COMPONENTE QR REAL LOCAL (CODIFICACIÓN ESTÁNDAR ESCANEABLE)

function generarMatrizQRReal(texto: string): number[][] {
  const bytes: number[] = [];
  for (let i = 0; i < texto.length; i++) {
    bytes.push(texto.charCodeAt(i) & 0xff);
  }

  // Seleccionar versión mínima (1 a 6) en modo Byte con corrección L
  const capacidadesBytes = [0, 17, 32, 53, 78, 106, 134];
  let version = 1;
  while (version <= 6 && bytes.length > capacidadesBytes[version]) {
    version++;
  }
  if (version > 6) version = 6;

  const size = version * 4 + 17;
  const grid: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => -1)
  );
  const reservado: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const ponerFinder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r;
        const cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const enBorde = r === 0 || r === 6 || c === 0 || c === 6;
        const enCentro = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const separador = r === -1 || r === 7 || c === -1 || c === 7;
        grid[rr][cc] = !separador && (enBorde || enCentro) ? 1 : 0;
        reservado[rr][cc] = true;
      }
    }
  };

  ponerFinder(0, 0);
  ponerFinder(0, size - 7);
  ponerFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    if (!reservado[6][i]) {
      grid[6][i] = bit;
      reservado[6][i] = true;
    }
    if (!reservado[i][6]) {
      grid[i][6] = bit;
      reservado[i][6] = true;
    }
  }

  // Alignment pattern para versiones >= 2
  if (version >= 2) {
    const centros: Record<number, number[]> = {
      2: [6, 18],
      3: [6, 22],
      4: [6, 26],
      5: [6, 30],
      6: [6, 34],
    };
    const coords = centros[version] || [];
    for (const rCenter of coords) {
      for (const cCenter of coords) {
        if (
          (rCenter === 6 && cCenter === 6) ||
          (rCenter === 6 && cCenter === size - 7) ||
          (rCenter === size - 7 && cCenter === 6)
        ) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const rr = rCenter + dr;
            const cc = cCenter + dc;
            const val =
              Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)
                ? 1
                : 0;
            grid[rr][cc] = val;
            reservado[rr][cc] = true;
          }
        }
      }
    }
  }

  // Dark module fijo
  grid[size - 8][8] = 1;
  reservado[size - 8][8] = true;

  // Reservar celdas de información de formato (nivel L + máscara 0)
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reservado[8][i] = true;
      reservado[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reservado[8][size - 1 - i] = true;
    reservado[size - 1 - i][8] = true;
  }

  // Construir flujo de bits (Modo Byte = 0100, longitud 8 bits para v1-6, datos, terminador, relleno)
  const totalDataCodewords = capacidadesBytes[version];
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let b = len - 1; b >= 0; b--) {
      bits.push((val >>> b) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const byte of bytes) {
    pushBits(byte, 8);
  }

  const maxDataBits = totalDataCodewords * 8;
  const terminatorLen = Math.min(4, Math.max(0, maxDataBits - bits.length));
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0 && bits.length < maxDataBits) {
    bits.push(0);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < maxDataBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  const dataCodewords: number[] = [];
  for (let i = 0; i < totalDataCodewords; i++) {
    let cw = 0;
    for (let b = 0; b < 8; b++) {
      cw = (cw << 1) | (bits[i * 8 + b] || 0);
    }
    dataCodewords.push(cw);
  }

  // Cálculo Reed-Solomon sobre GF(256) con polinomio primitivo 0x11d
  const expTable = new Array<number>(512);
  const logTable = new Array<number>(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    expTable[i] = x;
    logTable[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    expTable[i] = expTable[i - 255];
  }

  const gfMul = (a: number, b: number) => {
    if (a === 0 || b === 0) return 0;
    return expTable[logTable[a] + logTable[b]];
  };

  const eccCounts: Record<number, number> = {
    1: 7,
    2: 10,
    3: 15,
    4: 20,
    5: 26,
    6: 18, // por bloque en v6, simplificado para demostración corta
  };
  const eccLen = eccCounts[version] || 7;

  // Polinomio generador
  let gen = [1];
  for (let i = 0; i < eccLen; i++) {
    const factor = [1, expTable[i]];
    const nextGen = new Array<number>(gen.length + 1).fill(0);
    for (let r = 0; r < gen.length; r++) {
      for (let c = 0; c < factor.length; c++) {
        nextGen[r + c] ^= gfMul(gen[r], factor[c]);
      }
    }
    gen = nextGen;
  }

  const msg = [...dataCodewords, ...new Array<number>(eccLen).fill(0)];
  for (let i = 0; i < dataCodewords.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  const eccCodewords = msg.slice(dataCodewords.length);
  const finalBits: number[] = [];
  for (const cw of [...dataCodewords, ...eccCodewords]) {
    for (let b = 7; b >= 0; b--) {
      finalBits.push((cw >>> b) & 1);
    }
  }

  // Colocar bits en zigzag con máscara 0 ((r + c) % 2 === 0)
  let bitCursor = 0;
  let col = size - 1;
  let goingUp = true;

  while (col > 0) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) {
      const r = goingUp ? size - 1 - i : i;
      for (let offset = 0; offset < 2; offset++) {
        const c = col - offset;
        if (!reservado[r][c]) {
          let bit = bitCursor < finalBits.length ? finalBits[bitCursor++] : 0;
          if ((r + c) % 2 === 0) bit ^= 1;
          grid[r][c] = bit;
        }
      }
    }
    col -= 2;
    goingUp = !goingUp;
  }

  // Patrón de información de formato estándar para Nivel L (01) y Máscara 0 (000) -> 111011111000100
  const formatBits = [1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0];
  const topLeftCoords = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ];
  for (let i = 0; i < 15; i++) {
    const [r, c] = topLeftCoords[i];
    grid[r][c] = formatBits[i];
  }
  for (let i = 0; i < 8; i++) {
    grid[size - 1 - i][8] = formatBits[i];
  }
  for (let i = 0; i < 7; i++) {
    grid[8][size - 7 + i] = formatBits[8 + i];
  }

  return grid;
}

function TarjetaQR({
  codigoQR,
  folio,
  alumno,
}: {
  codigoQR: string;
  folio: string;
  alumno: string;
}) {
  const matriz = useMemo(() => generarMatrizQRReal(codigoQR), [codigoQR]);
  const cellSize = 7;

  return (
    <View style={styles.qrCardInner}>
      <View style={styles.qrFrame}>
        {matriz.map((fila, rIdx) => (
          <View key={rIdx} style={{ flexDirection: 'row' }}>
            {fila.map((celda, cIdx) => (
              <View
                key={cIdx}
                style={{
                  width: cellSize,
                  height: cellSize,
                  backgroundColor: celda === 1 ? '#0F172A' : '#FFFFFF',
                }}
              />
            ))}
          </View>
        ))}
      </View>
      <Text style={styles.qrCodeLabel}>Código QR: {codigoQR}</Text>
      <Text style={styles.qrBackupNote}>
        Respaldo sin batería/QR: folio {folio} · {alumno}
      </Text>
    </View>
  );
}

// 4. DATOS INICIALES DEL CATALOGO Y RECIBOS

const CATALOGO_INICIAL: Producto[] = [
  { id: 'p1',
    nombre: 'Mollete con queso',
      precio: 25, categoria: 'Comida',
    stock: 10, vendidos: 44,
    recomendado: true, 
    archivoImagen:'mollete.png' },
  { id: 'p2', nombre: 'Chilaquiles verdes', precio: 45, categoria: 'Comida', stock: 7, vendidos: 49, recomendado: true, archivoImagen: 'chilaquilesver.png' },
  { id: 'p3', nombre: 'Torta de jamón', precio: 30, categoria: 'Comida', stock: 8, vendidos: 39, recomendado: false, archivoImagen: 'torta.png' },
  { id: 'p4', nombre: 'Burrito de frijoles con queso', precio: 22, categoria: 'Comida', stock: 15, vendidos: 35, recomendado: false, archivoImagen: 'burritofri.png' },
  { id: 'p5', nombre: 'Sándwich de jamón y queso', precio: 25, categoria: 'Comida', stock: 14, vendidos: 32, recomendado: false, archivoImagen: 'sandwich.png' },
  { id: 'p6', nombre: 'Sincronizada sencilla', precio: 20, categoria: 'Comida', stock: 16, vendidos: 28, recomendado: false, archivoImagen: 'quesadilla.png' },
  { id: 'p7', nombre: 'Enchiladas rojas', precio: 36, categoria: 'Comida', stock: 9, vendidos: 25, recomendado: false, archivoImagen: 'chilaquilesroj.png' },

  { id: 'p8', nombre: 'Jugo de naranja', precio: 18, categoria: 'Bebidas', stock: 14, vendidos: 60, recomendado: false, archivoImagen: 'jugonar.png' },
  { id: 'p9', nombre: 'Agua natural', precio: 15, categoria: 'Bebidas', stock: 20, vendidos: 55, recomendado: false, archivoImagen: 'agua.png' },
  { id: 'p10', nombre: 'Agua botella 600ml', precio: 12, categoria: 'Bebidas', stock: 25, vendidos: 58, recomendado: false, archivoImagen: 'aguabot.png' },
  { id: 'p11', nombre: 'Agua de horchata', precio: 15, categoria: 'Bebidas', stock: 18, vendidos: 41, recomendado: false, archivoImagen: 'aguahor.png' },
  { id: 'p12', nombre: 'Agua de jamaica', precio: 15, categoria: 'Bebidas', stock: 18, vendidos: 38, recomendado: false, archivoImagen: 'aguajam.png' },
  { id: 'p13', nombre: 'Jugo de manzana', precio: 14, categoria: 'Bebidas', stock: 20, vendidos: 30, recomendado: false, archivoImagen: 'jugoman.png' },

  { id: 'p14', nombre: 'Papas preparadas', precio: 28, categoria: 'Snacks', stock: 9, vendidos: 51, recomendado: false, archivoImagen: 'papas.png' },
  { id: 'p15', nombre: 'Vaso de frutas', precio: 22, categoria: 'Snacks', stock: 15, vendidos: 47, recomendado: true, archivoImagen: 'vaso.png' },
  { id: 'p16', nombre: 'Barra de granola', precio: 12, categoria: 'Snacks', stock: 25, vendidos: 43, recomendado: false, archivoImagen: 'barra.png' },
  { id: 'p17', nombre: 'Cacahuates japoneses', precio: 14, categoria: 'Snacks', stock: 22, vendidos: 46, recomendado: false, archivoImagen: 'cacahuates.png' },
  { id: 'p18', nombre: 'Cacahuates enchilados', precio: 14, categoria: 'Snacks', stock: 22, vendidos: 37, recomendado: false, archivoImagen: 'cacahuatesenchi.png' },
  { id: 'p19', nombre: 'Galletas de chocolate', precio: 15, categoria: 'Snacks', stock: 20, vendidos: 34, recomendado: false, archivoImagen: 'galletas.png' },
  { id: 'p20', nombre: 'Yogurt con fruta', precio: 18, categoria: 'Snacks', stock: 12, vendidos: 26, recomendado: false, archivoImagen: 'yogurt.png' },
];

const PEDIDOS_INICIALES: Pedido[] = [
  {
    id: 'ord-101',
    folio: 'PED-101',
    codigoQR: 'CAF-701',
    alumno: 'Sebas',
    matricula: '2230501',
    fecha: 'Hoy · 09:40 a.m.',
    estado: 'Listo',
    items: [
      { nombre: 'Mollete con queso', cantidad: 1, precioUnitario: 25 },
      { nombre: 'Jugo de naranja', cantidad: 1, precioUnitario: 18 },
    ],
    total: 43,
  },
];

// 5. APLICACIÓN PRINCIPAL QRECESO

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();

  const [autenticado, setAutenticado] = useState(false);
  const [rolSeleccionado, setRolSeleccionado] = useState<RolUsuario>('alumno');
  const [modoAuth, setModoAuth] = useState<'login' | 'registro'>('login');
  const [nombreUsuario, setNombreUsuario] = useState('Sebas');
  const [matriculaInput, setMatriculaInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [strikes, setStrikes] = useState(0);

  const [tabAlumno, setTabAlumno] = useState<'menu' | 'carrito' | 'historial'>('menu');
  const [tabEmpleado, setTabEmpleado] = useState<'escaner' | 'agregar' | 'inventario'>('escaner');

  const [productos, setProductos] = useState<Producto[]>(CATALOGO_INICIAL);
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>(PEDIDOS_INICIALES);
  const [categoriaActiva, setCategoriaActiva] = useState<'Todas' | CategoriaProducto>('Todas');

  // Escáner con cámara real
  const [camaraAbierta, setCamaraAbierta] = useState(false);
  const [bloqueoLectura, setBloqueoLectura] = useState(false);
  const [pedidoEscaneado, setPedidoEscaneado] = useState<Pedido | null>(null);

  // Ruleta por presupuesto
  const [presupuestoTexto, setPresupuestoTexto] = useState('40');
  const [resultadoRuleta, setResultadoRuleta] = useState<Producto | null>(null);
  const [avisoRuleta, setAvisoRuleta] = useState<string>('');
  const [girandoRuleta, setGirandoRuleta] = useState(false);

  // Formulario Empleado: Agregar producto
  const [prodNombre, setProdNombre] = useState('');
  const [prodPrecio, setProdPrecio] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodCategoria, setProdCategoria] = useState<CategoriaProducto>('Comida');
  const [prodArchivo, setProdArchivo] = useState<string>(ARCHIVOS_DISPONIBLES[0]);
  const [prodRecomendado, setProdRecomendado] = useState(false);

  const recomendaciones = useMemo(
    () => productos.filter((p) => p.recomendado && p.stock > 0),
    [productos]
  );

  const topVendidos = useMemo(
    () => [...productos].sort((a, b) => b.vendidos - a.vendidos).slice(0, 10),
    [productos]
  );

  const productosFiltrados = useMemo(() => {
    if (categoriaActiva === 'Todas') return productos;
    return productos.filter((p) => p.categoria === categoriaActiva);
  }, [productos, categoriaActiva]);

  const totalItemsCarrito = useMemo(
    () => carrito.reduce((acc, item) => acc + item.cantidad, 0),
    [carrito]
  );

  const totalDineroCarrito = useMemo(
    () => carrito.reduce((acc, item) => acc + item.producto.precio * item.cantidad, 0),
    [carrito]
  );

  const totalGastadoHistorial = useMemo(
    () => pedidos.reduce((acc, ped) => acc + ped.total, 0),
    [pedidos]
  );

  const manejarEntrada = () => {
    const matLimpia = matriculaInput.trim().toLowerCase();

    if (rolSeleccionado === 'alumno' && matLimpia === 'strike3') {
      Alert.alert(
        'Cuenta suspendida (3/3 Strikes)',
        'Has acumulado 3 pedidos sin recoger en cafetería. Acude a administración para aclarar tu estatus.'
      );
      return;
    }

    if (modoAuth === 'registro' && !nombreUsuario.trim()) {
      Alert.alert('Falta nombre', 'Escribe tu nombre para crear tu cuenta.');
      return;
    }

    if (!nombreUsuario.trim()) {
      setNombreUsuario(rolSeleccionado === 'alumno' ? 'Sebas' : 'Personal Cafetería');
    }

    setAutenticado(true);
    setTabAlumno('menu');
    setTabEmpleado('escaner');
  };

  const cerrarSesion = () => {
    setAutenticado(false);
    setMatriculaInput('');
    setPasswordInput('');
    setPedidoEscaneado(null);
    setCamaraAbierta(false);
    setBloqueoLectura(false);
  };

  const agregarAlCarrito = (producto: Producto) => {
    if (strikes >= 3) {
      Alert.alert('Cuenta restringida', 'Tienes 3/3 strikes activos.');
      return;
    }

    if (producto.stock <= 0) {
      Alert.alert('Agotado', `${producto.nombre} ya no tiene stock disponible.`);
      return;
    }

    const existente = carrito.find((i) => i.producto.id === producto.id);
    const cantidadActual = existente ? existente.cantidad : 0;

    if (cantidadActual + 1 > producto.stock) {
      Alert.alert('Stock límite', `Solo quedan ${producto.stock} unidades de ${producto.nombre}.`);
      return;
    }

    if (existente) {
      setCarrito((prev) =>
        prev.map((i) =>
          i.producto.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i
        )
      );
    } else {
      setCarrito((prev) => [...prev, { producto, cantidad: 1 }]);
    }
  };

  const cambiarCantidadCarrito = (productoId: string, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.producto.id !== productoId) return item;
          const nueva = item.cantidad + delta;
          if (nueva > item.producto.stock) {
            Alert.alert('Stock límite', `Solo hay ${item.producto.stock} disponibles.`);
            return item;
          }
          return { ...item, cantidad: nueva };
        })
        .filter((item) => item.cantidad > 0)
    );
  };

  const confirmarPedido = () => {
    if (carrito.length === 0) {
      Alert.alert('Carrito vacío', 'Agrega al menos un producto antes de pedir.');
      return;
    }

    const numeroFolio = 101 + pedidos.length;
    const numeroQR = 700 + pedidos.length + 1;

    const nuevoPedido: Pedido = {
      id: `ord-${Date.now()}`,
      folio: `PED-${numeroFolio}`,
      codigoQR: `CAF-${numeroQR}`,
      alumno: nombreUsuario || 'Sebas',
      matricula: matriculaInput.trim() || '2230501',
      fecha: `Hoy · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      estado: 'Listo',
      items: carrito.map((c) => ({
        nombre: c.producto.nombre,
        cantidad: c.cantidad,
        precioUnitario: c.producto.precio,
      })),
      total: totalDineroCarrito,
    };

    setProductos((prev) =>
      prev.map((prod) => {
        const comprado = carrito.find((c) => c.producto.id === prod.id);
        if (!comprado) return prod;
        return {
          ...prod,
          stock: Math.max(0, prod.stock - comprado.cantidad),
          vendidos: prod.vendidos + comprado.cantidad,
        };
      })
    );

    setPedidos((prev) => [nuevoPedido, ...prev]);
    setCarrito([]);
    setTabAlumno('historial');
    Alert.alert('¡Pedido confirmado!', `Tu código QR es ${nuevoPedido.codigoQR}`);
  };

  const girarRuletaPresupuesto = () => {
    if (girandoRuleta) return;
    const monto = parseFloat(presupuestoTexto);

    if (isNaN(monto) || monto <= 0) {
      setResultadoRuleta(null);
      setAvisoRuleta('Ingresa un presupuesto válido mayor a $0.');
      return;
    }

    const candidatos = productos.filter((p) => p.stock > 0 && p.precio <= monto);
    if (candidatos.length === 0) {
      setResultadoRuleta(null);
      setAvisoRuleta(`Con $${monto.toFixed(2)} no alcanza ningún producto con stock.`);
      return;
    }

    setGirandoRuleta(true);
    setAvisoRuleta('Buscando opciones para tu presupuesto...');
    setResultadoRuleta(null);

    setTimeout(() => {
      const elegido = candidatos[Math.floor(Math.random() * candidatos.length)];
      setResultadoRuleta(elegido);
      setAvisoRuleta('');
      setGirandoRuleta(false);
    }, 550);
  };

  // Camara  para escanear QR 

  const abrirCamaraQR = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Permiso denegado', 'Activa el permiso de cámara para escanear códigos QR.');
        return;
      }
    }
    setPedidoEscaneado(null);
    setBloqueoLectura(false);
    setCamaraAbierta(true);
  };

  const alEscanearCodigo = (result: BarcodeScanningResult) => {
    if (bloqueoLectura) return;
    setBloqueoLectura(true);
    setCamaraAbierta(false);

    const lectura = (result.data || '').trim().toUpperCase();
    const encontrado = pedidos.find(
      (p) =>
        p.codigoQR.toUpperCase() === lectura ||
        lectura.includes(p.codigoQR.toUpperCase())
    );

    if (!encontrado) {
      setPedidoEscaneado(null);
      Alert.alert('QR no válido', 'El código escaneado no corresponde a un pedido de la cafetería.');
      return;
    }

    setPedidoEscaneado(encontrado);
  };

  const resolverCompraEscaneada = (
    resolucion: 'entregado' | 'no_recogido' | 'no_entregado'
  ) => {
    if (!pedidoEscaneado) return;

    const nuevoEstado: EstadoPedido =
      resolucion === 'entregado'
        ? 'Entregado'
        : resolucion === 'no_recogido'
        ? 'No recogido'
        : 'No entregado';

    setPedidos((prev) =>
      prev.map((ped) =>
        ped.id === pedidoEscaneado.id ? { ...ped, estado: nuevoEstado } : ped
      )
    );

    if (resolucion === 'no_recogido') {
      const nuevosStrikes = Math.min(3, strikes + 1);
      setStrikes(nuevosStrikes);

      if (nuevosStrikes >= 3) {
        Alert.alert(
          'Cuenta bloqueada temporalmente',
          'Tu cuenta fue bloqueada temporalmente por acumular 3/3 strikes de pedidos no recogidos.'
        );
      } else {
        Alert.alert(
          'No recogió',
          `Se registró como no recogido y se sumó 1 strike (${nuevosStrikes}/3).`
        );
      }
    } else if (resolucion === 'no_entregado') {
      Alert.alert(
        'No entregado',
        'El pedido quedó marcado como no entregado sin sumar strike al alumno.'
      );
    } else {
      Alert.alert('Compra autorizada', 'El pedido quedó marcado como entregado.');
    }

    setPedidoEscaneado(null);
    setBloqueoLectura(false);
  };

  const crearNuevoProducto = () => {
    const precioNum = parseFloat(prodPrecio);
    const stockNum = parseInt(prodStock, 10);

    if (!prodNombre.trim() || isNaN(precioNum) || precioNum <= 0) {
      Alert.alert('Datos inválidos', 'Escribe el nombre del producto y un precio mayor a 0.');
      return;
    }

    const nuevo: Producto = {
      id: `p-${Date.now()}`,
      nombre: prodNombre.trim(),
      precio: precioNum,
      categoria: prodCategoria,
      stock: isNaN(stockNum) || stockNum < 0 ? 5 : stockNum,
      vendidos: 1,
      recomendado: prodRecomendado,
      archivoImagen: prodArchivo,
    };

    setProductos((prev) => [nuevo, ...prev]);
    setProdNombre('');
    setProdPrecio('');
    setProdStock('10');
    setProdRecomendado(false);
    Alert.alert('Producto implementado', `${nuevo.nombre} ya aparece en el menú del alumno.`);
    setTabEmpleado('inventario');
  };

  const actualizarStock = (id: string, delta: number) => {
    setProductos((prev) =>
      prev.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p))
    );
  };

  if (!autenticado) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <StatusBar barStyle="dark-content" />
        <ScrollView contentContainerStyle={styles.authScroll}>
          <Text style={styles.authTitle}>Cafetería Escolar</Text>
          <Text style={styles.authSubtitle}>Elige cómo vas a entrar</Text>

          <View style={styles.roleRow}>
            <TouchableOpacity
              style={[
                styles.roleBtn,
                rolSeleccionado === 'alumno' ? styles.roleBtnActive : styles.roleBtnInactive,
              ]}
              onPress={() => setRolSeleccionado('alumno')}
            >
              <Text style={styles.roleBtnText}>Alumno</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.roleBtn,
                rolSeleccionado === 'empleado' ? styles.roleBtnActive : styles.roleBtnInactive,
              ]}
              onPress={() => setRolSeleccionado('empleado')}
            >
              <Text style={styles.roleBtnText}>Empleado</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.authTabs}>
            <TouchableOpacity onPress={() => setModoAuth('login')}>
              <Text
                style={[
                  styles.authTabText,
                  modoAuth === 'login' && styles.authTabTextActive,
                ]}
              >
                Iniciar sesión
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setModoAuth('registro')}>
              <Text
                style={[
                  styles.authTabText,
                  modoAuth === 'registro' && styles.authTabTextActive,
                ]}
              >
                Crear cuenta
              </Text>
            </TouchableOpacity>
          </View>

          {modoAuth === 'registro' && (
            <TextInput
              style={styles.authInput}
              placeholder="Tu nombre (ej. Sebas)"
              placeholderTextColor="#94A3B8"
              value={nombreUsuario}
              onChangeText={setNombreUsuario}
            />
          )}

          <TextInput
            style={styles.authInput}
            placeholder={
              rolSeleccionado === 'alumno'
                ? 'Matrícula (prueba "strike3" para ver suspensión)'
                : 'ID de empleado (ej. EMP-01)'
            }
            placeholderTextColor="#94A3B8"
            value={matriculaInput}
            onChangeText={setMatriculaInput}
            autoCapitalize="none"
          />

          <TextInput
            style={styles.authInput}
            placeholder="Contraseña"
            placeholderTextColor="#94A3B8"
            secureTextEntry
            value={passwordInput}
            onChangeText={setPasswordInput}
          />

          <TouchableOpacity style={styles.enterBtn} onPress={manejarEntrada}>
            <Text style={styles.enterBtnText}>Entrar ({rolSeleccionado})</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.mainContainer}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.topHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Cafetería</Text>
          <Text style={styles.headerSub}>
            {nombreUsuario} · {rolSeleccionado === 'alumno' ? 'Alumno' : 'Empleado'} · Strikes:{' '}
            {strikes}/3
          </Text>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={cerrarSesion}>
          <Text style={styles.logoutBtnText}>Salir</Text>
        </TouchableOpacity>
      </View>

      {rolSeleccionado === 'alumno' && (
        <View style={{ flex: 1 }}>
          {tabAlumno === 'menu' && (
            <ScrollView contentContainerStyle={styles.scrollBody}>
              <Text style={styles.sectionHeading}>Recomendaciones</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 18 }}
              >
                {recomendaciones.map((item) => (
                  <View key={item.id} style={styles.recCard}>
                    <View style={{ alignItems: 'center', marginBottom: 8 }}>
                      <ImagenProducto archivo={item.archivoImagen} size={62} />
                    </View>
                    <Text style={styles.recTitle} numberOfLines={2}>
                      {item.nombre}
                    </Text>
                    <Text style={styles.priceGreen}>${item.precio.toFixed(2)}</Text>
                    <Text style={styles.stockMuted}>Quedan: {item.stock}</Text>
                    <TouchableOpacity
                      style={styles.blueBtnSmall}
                      onPress={() => agregarAlCarrito(item)}
                    >
                      <Text style={styles.blueBtnText}>+ Agregar</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>

              <View style={styles.ruletaCard}>
                <Text style={styles.ruletaHeading}>Ruleta por presupuesto</Text>
                <Text style={styles.ruletaSub}>¿Indeciso? Pon cuánto traes y gira:</Text>

                <View style={styles.ruletaInputRow}>
                  <TextInput
                    style={styles.ruletaInput}
                    keyboardType="numeric"
                    value={presupuestoTexto}
                    onChangeText={setPresupuestoTexto}
                    placeholder="Ej. 40"
                  />
                  <TouchableOpacity
                    style={styles.ruletaSpinBtn}
                    onPress={girarRuletaPresupuesto}
                  >
                    <Text style={styles.blueBtnText}>
                      {girandoRuleta ? '...' : 'Girar'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {avisoRuleta !== '' && (
                  <Text style={styles.ruletaNotice}>{avisoRuleta}</Text>
                )}

                {resultadoRuleta && (
                  <View style={styles.ruletaResultBox}>
                    <ImagenProducto archivo={resultadoRuleta.archivoImagen} size={52} />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.ruletaWinnerName}>{resultadoRuleta.nombre}</Text>
                      <Text style={styles.priceGreen}>
                        ${resultadoRuleta.precio.toFixed(2)} · Quedan: {resultadoRuleta.stock}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.blueBtnCompact}
                      onPress={() => agregarAlCarrito(resultadoRuleta)}
                    >
                      <Text style={styles.blueBtnText}>+ Pedir</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              <Text style={styles.sectionHeading}>Top 10 más vendidos</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 18 }}
              >
                {topVendidos.map((item, idx) => (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.topCard}
                    onPress={() => agregarAlCarrito(item)}
                  >
                    <Text style={styles.topRank}>#{idx + 1}</Text>
                    <Text style={styles.topName} numberOfLines={1}>
                      {item.nombre}
                    </Text>
                    <Text style={styles.priceGreen}>${item.precio.toFixed(2)}</Text>
                    <Text style={styles.stockMuted}>{item.vendidos} vendidos</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.sectionHeading}>Categorías y stock</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 14 }}
              >
                {(['Todas', 'Comida', 'Bebidas', 'Snacks'] as const).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.catChip,
                      categoriaActiva === cat && styles.catChipActive,
                    ]}
                    onPress={() => setCategoriaActiva(cat)}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        categoriaActiva === cat && styles.catChipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {productosFiltrados.map((item) => (
                <View key={item.id} style={styles.listCard}>
                  <ImagenProducto archivo={item.archivoImagen} size={56} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.listCardTitle}>{item.nombre}</Text>
                    <Text style={styles.listCardMeta}>
                      {item.categoria} · ${item.precio.toFixed(2)} · Stock: {item.stock}{' '}
                      disponibles
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      styles.blueBtnCompact,
                      item.stock <= 0 && { backgroundColor: '#94A3B8' },
                    ]}
                    onPress={() => agregarAlCarrito(item)}
                  >
                    <Text style={styles.blueBtnText}>
                      {item.stock > 0 ? 'Agregar' : 'Agotado'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          {tabAlumno === 'carrito' && (
            <View style={{ flex: 1, padding: 16 }}>
              <Text style={styles.sectionHeading}>Tu carrito de receso</Text>
              {carrito.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyBoxText}>
                    Aún no agregas productos. Elige algo del menú o usa la ruleta.
                  </Text>
                </View>
              ) : (
                <>
                  <FlatList
                    data={carrito}
                    keyExtractor={(item) => item.producto.id}
                    renderItem={({ item }) => (
                      <View style={styles.listCard}>
                        <ImagenProducto archivo={item.producto.archivoImagen} size={50} />
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <Text style={styles.listCardTitle}>{item.producto.nombre}</Text>
                          <Text style={styles.priceGreen}>
                            ${(item.producto.precio * item.cantidad).toFixed(2)}
                          </Text>
                        </View>
                        <View style={styles.qtyRow}>
                          <TouchableOpacity
                            style={styles.qtyBtn}
                            onPress={() => cambiarCantidadCarrito(item.producto.id, -1)}
                          >
                            <Text style={styles.qtyBtnText}>-</Text>
                          </TouchableOpacity>
                          <Text style={styles.qtyNumber}>{item.cantidad}</Text>
                          <TouchableOpacity
                            style={styles.qtyBtn}
                            onPress={() => cambiarCantidadCarrito(item.producto.id, 1)}
                          >
                            <Text style={styles.qtyBtnText}>+</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  />

                  <View style={styles.checkoutSummary}>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>Total a pagar en barra</Text>
                      <Text style={styles.summaryTotal}>
                        ${totalDineroCarrito.toFixed(2)}
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.enterBtn} onPress={confirmarPedido}>
                      <Text style={styles.enterBtnText}>Confirmar pedido y generar QR</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          )}

          {tabAlumno === 'historial' && (
            <ScrollView contentContainerStyle={styles.scrollBody}>
              <View style={styles.spentBanner}>
                <Text style={styles.spentLabel}>Total gastado</Text>
                <Text style={styles.spentAmount}>${totalGastadoHistorial.toFixed(2)}</Text>
                <Text style={styles.spentSub}>
                  {pedidos.length} recibo(s) · Strikes actuales: {strikes}/3
                </Text>
              </View>

              {pedidos.map((ped) => (
                <View key={ped.id} style={styles.receiptCard}>
                  <View style={styles.receiptHeader}>
                    <View>
                      <Text style={styles.receiptFolio}>Recibo {ped.folio}</Text>
                      <Text style={styles.receiptDate}>{ped.fecha}</Text>
                    </View>
                    <Text
                      style={[
                        styles.receiptStatus,
                        ped.estado === 'No recogido' && { color: '#DC2626' },
                        ped.estado === 'Entregado' && { color: '#16A34A' },
                      ]}
                    >
                      {ped.estado}
                    </Text>
                  </View>

                  <TarjetaQR
                    codigoQR={ped.codigoQR}
                    folio={ped.folio}
                    alumno={ped.alumno}
                  />

                  {ped.items.map((it, idx) => (
                    <View key={idx} style={styles.receiptLine}>
                      <Text style={styles.receiptItemText}>
                        {it.cantidad}x {it.nombre}
                      </Text>
                      <Text style={styles.receiptItemPrice}>
                        ${(it.cantidad * it.precioUnitario).toFixed(2)}
                      </Text>
                    </View>
                  ))}

                  <View style={styles.receiptTotalRow}>
                    <Text style={styles.receiptTotalLabel}>Total</Text>
                    <Text style={styles.receiptTotalValue}>${ped.total.toFixed(2)}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}

          <View style={styles.bottomBar}>
            <TouchableOpacity
              style={[
                styles.bottomTab,
                tabAlumno === 'menu' ? styles.bottomTabActive : styles.bottomTabInactive,
              ]}
              onPress={() => setTabAlumno('menu')}
            >
              <Text style={styles.bottomTabText}>Menú</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.bottomTab,
                tabAlumno === 'carrito' ? styles.bottomTabActive : styles.bottomTabInactive,
              ]}
              onPress={() => setTabAlumno('carrito')}
            >
              <Text style={styles.bottomTabText}>Carrito ({totalItemsCarrito})</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.bottomTab,
                tabAlumno === 'historial' ? styles.bottomTabActive : styles.bottomTabInactive,
              ]}
              onPress={() => setTabAlumno('historial')}
            >
              <Text style={styles.bottomTabText}>Historial</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {rolSeleccionado === 'empleado' && (
        <View style={{ flex: 1 }}>
          {tabEmpleado === 'escaner' && (
            <ScrollView contentContainerStyle={styles.scrollBody}>
              <Text style={styles.sectionHeading}>Escanear QR para autorizar compra</Text>

              <View style={styles.scannerCard}>
                {!camaraAbierta ? (
                  <TouchableOpacity style={styles.enterBtn} onPress={abrirCamaraQR}>
                    <Text style={styles.enterBtnText}>Abrir cámara y escanear QR</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.cameraWrapper}>
                    <CameraView
                      style={styles.cameraView}
                      facing="back"
                      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                      onBarcodeScanned={alEscanearCodigo}
                    />
                    <TouchableOpacity
                      style={[styles.logoutBtn, { marginTop: 12, alignSelf: 'center' }]}
                      onPress={() => {
                        setCamaraAbierta(false);
                        setBloqueoLectura(false);
                      }}
                    >
                      <Text style={styles.logoutBtnText}>Cerrar cámara</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {pedidoEscaneado && (
                  <View style={styles.scanResultBox}>
                    <Text style={styles.receiptFolio}>
                      {pedidoEscaneado.alumno} ({pedidoEscaneado.matricula})
                    </Text>
                    <Text style={styles.receiptDate}>
                      Folio de respaldo: {pedidoEscaneado.folio} · QR: {pedidoEscaneado.codigoQR}
                    </Text>

                    {pedidoEscaneado.items.map((it, i) => (
                      <Text key={i} style={styles.receiptItemText}>
                        • {it.cantidad}x {it.nombre} (${(it.cantidad * it.precioUnitario).toFixed(2)})
                      </Text>
                    ))}

                    <Text style={[styles.priceGreen, { marginTop: 8, fontSize: 16 }]}>
                      Total: ${pedidoEscaneado.total.toFixed(2)}
                    </Text>

                    <View style={styles.empActionsRow}>
                      <TouchableOpacity
                        style={[styles.blueBtnSmall, { flex: 1, backgroundColor: '#16A34A' }]}
                        onPress={() => resolverCompraEscaneada('entregado')}
                      >
                        <Text style={styles.blueBtnText}>Autorizar compra</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.blueBtnSmall, { flex: 1, backgroundColor: '#DC2626' }]}
                        onPress={() => resolverCompraEscaneada('no_recogido')}
                      >
                        <Text style={styles.blueBtnText}>No recogió</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.blueBtnSmall, { flex: 1, backgroundColor: '#F59E0B' }]}
                        onPress={() => resolverCompraEscaneada('no_entregado')}
                      
                      >
                        <Text style={styles.blueBtnText}>No entregado</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            </ScrollView>
          )}

          {tabEmpleado === 'agregar' && (
            <ScrollView contentContainerStyle={styles.scrollBody}>
              <Text style={styles.sectionHeading}>Implementar nuevo producto</Text>

              <Text style={styles.fieldLabel}>Nombre del producto</Text>
              <TextInput
                style={styles.authInput}
                placeholder="Ej. Burrito de deshebrada"
                value={prodNombre}
                onChangeText={setProdNombre}
              />

              <Text style={styles.fieldLabel}>Precio ($ MXN)</Text>
              <TextInput
                style={styles.authInput}
                placeholder="Ej. 35"
                keyboardType="numeric"
                value={prodPrecio}
                onChangeText={setProdPrecio}
              />

              <Text style={styles.fieldLabel}>Stock inicial</Text>
              <TextInput
                style={styles.authInput}
                placeholder="Ej. 12"
                keyboardType="numeric"
                value={prodStock}
                onChangeText={setProdStock}
              />

              <Text style={styles.fieldLabel}>Categoría</Text>
              <View style={styles.chipWrap}>
                {(['Comida', 'Bebidas', 'Snacks'] as const).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catChip, prodCategoria === cat && styles.catChipActive]}
                    onPress={() => setProdCategoria(cat)}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        prodCategoria === cat && styles.catChipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Imagen local (PNG en assets/productos/)</Text>
              <View style={styles.chipWrap}>
                {ARCHIVOS_DISPONIBLES.map((arch) => (
                  <TouchableOpacity
                    key={arch}
                    style={[styles.catChip, prodArchivo === arch && styles.catChipActive]}
                    onPress={() => setProdArchivo(arch)}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        prodArchivo === arch && styles.catChipTextActive,
                      ]}
                    >
                      {arch}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.previewBox}>
                <ImagenProducto archivo={prodArchivo} size={60} />
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text style={styles.listCardTitle}>
                    {prodNombre.trim() || 'Vista previa del producto'}
                  </Text>
                  <Text style={styles.listCardMeta}>
                    Archivo asignado: {prodArchivo}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.catChip, { alignSelf: 'flex-start', marginBottom: 16 }]}
                onPress={() => setProdRecomendado(!prodRecomendado)}
              >
                <Text style={styles.catChipText}>
                  {prodRecomendado ? '✓ Destacado en Recomendaciones' : '+ Marcar como Recomendado'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.enterBtn} onPress={crearNuevoProducto}>
                <Text style={styles.enterBtnText}>Guardar e implementar producto</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {tabEmpleado === 'inventario' && (
            <ScrollView contentContainerStyle={styles.scrollBody}>
              <Text style={styles.sectionHeading}>Inventario y stock actual</Text>
              {productos.map((item) => (
                <View key={item.id} style={styles.listCard}>
                  <ImagenProducto archivo={item.archivoImagen} size={52} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.listCardTitle}>{item.nombre}</Text>
                    <Text style={styles.listCardMeta}>
                      ${item.precio.toFixed(2)} · Stock: {item.stock}
                    </Text>
                  </View>
                  <View style={styles.qtyRow}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => actualizarStock(item.id, -1)}
                    >
                      <Text style={styles.qtyBtnText}>-1</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => actualizarStock(item.id, 1)}
                    >
                      <Text style={styles.qtyBtnText}>+1</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}

          <View style={styles.bottomBar}>
            <TouchableOpacity
              style={[
                styles.bottomTab,
                tabEmpleado === 'escaner' ? styles.bottomTabActive : styles.bottomTabInactive,
              ]}
              onPress={() => setTabEmpleado('escaner')}
            >
              <Text style={styles.bottomTabText}>Escanear QR</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.bottomTab,
                tabEmpleado === 'agregar' ? styles.bottomTabActive : styles.bottomTabInactive,
              ]}
              onPress={() => setTabEmpleado('agregar')}
            >
              <Text style={styles.bottomTabText}>+ Producto</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.bottomTab,
                tabEmpleado === 'inventario' ? styles.bottomTabActive : styles.bottomTabInactive,
              ]}
              onPress={() => setTabEmpleado('inventario')}
            >
              <Text style={styles.bottomTabText}>Stock</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

// 6. ESTILOS

const styles = StyleSheet.create({
  authContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  authScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  authTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  authSubtitle: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  roleBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  roleBtnActive: {
    backgroundColor: '#1D4ED8',
  },
  roleBtnInactive: {
    backgroundColor: '#64748B',
  },
  roleBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  authTabs: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  authTabText: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '600',
    paddingBottom: 4,
  },
  authTabTextActive: {
    color: '#1D4ED8',
    borderBottomWidth: 2,
    borderColor: '#1D4ED8',
  },
  authInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 12,
  },
  enterBtn: {
    backgroundColor: '#b9df11',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  enterBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },

  mainContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#F8FAFC',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  logoutBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  scrollBody: {
    padding: 16,
    paddingBottom: 28,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },

  sinImagenBox: {
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
  },
  sinImagenTitulo: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
  },
  sinImagenSub: {
    fontSize: 8,
    color: '#64748B',
    marginTop: 2,
    textAlign: 'center',
  },

  recCard: {
    width: 165,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginRight: 12,
  },
  recTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  priceGreen: {
    fontSize: 15,
    fontWeight: '700',
    color: '#b9df11',
  },
  stockMuted: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 10,
  },
  blueBtnSmall: {
    backgroundColor: '#1D4ED8',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  blueBtnCompact: {
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  blueBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },

  ruletaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 18,
  },
  ruletaHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  ruletaSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 3,
    marginBottom: 10,
  },
  ruletaInputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ruletaInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0F172A',
  },
  ruletaSpinBtn: {
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 20,
    justifyContent: 'center',
    borderRadius: 10,
  },
  ruletaNotice: {
    marginTop: 10,
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  ruletaResultBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    flexDirection: 'row',
    alignItems: 'center',
  },
  ruletaWinnerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },

  topCard: {
    width: 145,
    backgroundColor: '#FEF9C3',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FDE047',
    padding: 12,
    marginRight: 10,
  },
  topRank: {
    fontSize: 13,
    fontWeight: '800',
    color: '#854D0E',
    marginBottom: 2,
  },
  topName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },

  catChip: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    marginRight: 8,
  },
  catChipActive: {
    backgroundColor: '#1D4ED8',
  },
  catChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  catChipTextActive: {
    color: '#FFFFFF',
  },

  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  listCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  listCardMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },

  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyBtn: {
    backgroundColor: '#E2E8F0',
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnText: {
    fontWeight: '800',
    color: '#0F172A',
    fontSize: 14,
  },
  qtyNumber: {
    fontWeight: '800',
    fontSize: 15,
    color: '#0F172A',
    minWidth: 18,
    textAlign: 'center',
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
  },
  emptyBoxText: {
    color: '#64748B',
    fontSize: 14,
    textAlign: 'center',
  },
  checkoutSummary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginTop: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryLabel: {
    fontSize: 15,
    color: '#475569',
    fontWeight: '600',
  },
  summaryTotal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },

  spentBanner: {
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    padding: 16,
    marginBottom: 14,
  },
  spentLabel: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
  },
  spentAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1E3A8A',
    marginVertical: 2,
  },
  spentSub: {
    fontSize: 12,
    color: '#64748B',
  },
  receiptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 14,
  },
  receiptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  receiptFolio: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  receiptDate: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  receiptStatus: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  qrCardInner: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  qrFrame: {
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
  },
  qrCodeLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 10,
  },
  qrBackupNote: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
    textAlign: 'center',
  },
  receiptLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  receiptItemText: {
    fontSize: 14,
    color: '#334155',
  },
  receiptItemPrice: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '600',
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
    paddingTop: 8,
  },
  receiptTotalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  receiptTotalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },

  scannerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  cameraWrapper: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  cameraView: {
    width: '100%',
    height: 300,
    borderRadius: 12,
  },
  scanResultBox: {
    marginTop: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 14,
  },

  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  previewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  empActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },

  bottomBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
  },
  bottomTab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  bottomTabActive: {
    backgroundColor: '#1D4ED8',
  },
  bottomTabInactive: {
    backgroundColor: '#64748B',
  },
  bottomTabText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});