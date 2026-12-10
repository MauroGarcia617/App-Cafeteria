CREATE DATABASE IF NOT EXISTS qreceso_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE qreceso_db;

-- 1. USUARIOS (Alumnos y Empleados + control de strikes)
CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  matricula VARCHAR(30) NOT NULL UNIQUE, -- Matrícula del alumno o ID de empleado (ej. '2230501', 'EMP-01')
  password VARCHAR(255) NOT NULL,
  rol ENUM('alumno', 'empleado') NOT NULL DEFAULT 'alumno',
  strikes TINYINT NOT NULL DEFAULT 0 CHECK (strikes BETWEEN 0 AND 3),
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. PRODUCTOS (Catálogo, Stock, Top 10, Recomendaciones y Ruleta)
CREATE TABLE productos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  precio DECIMAL(8,2) NOT NULL CHECK (precio > 0),
  categoria ENUM('Comida', 'Bebidas', 'Snacks') NOT NULL,
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  vendidos INT NOT NULL DEFAULT 0,
  recomendado BOOLEAN NOT NULL DEFAULT FALSE,
  archivo_imagen VARCHAR(100) NOT NULL DEFAULT 'mollete.png'
);

-- 3. PEDIDOS (Recibos, Código QR y Estado)
CREATE TABLE pedidos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  folio VARCHAR(20) NOT NULL UNIQUE,      -- Ej: 'PED-101'
  codigo_qr VARCHAR(30) NOT NULL UNIQUE,  -- Ej: 'CAF-701'
  usuario_id INT NOT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM('Listo', 'Entregado', 'No recogido') NOT NULL DEFAULT 'Listo',
  total DECIMAL(8,2) NOT NULL CHECK (total >= 0),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- 4. DETALLE DE CADA PEDIDO (Los items de cada recibo)
CREATE TABLE detalle_pedido (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pedido_id INT NOT NULL,
  producto_id INT NOT NULL,
  cantidad INT NOT NULL CHECK (cantidad > 0),
  precio_unitario DECIMAL(8,2) NOT NULL,
  FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
  FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- Usuarios de prueba (incluye tu cuenta y un empleado)
INSERT INTO usuarios (nombre, matricula, password, rol, strikes) VALUES
  ('Sebas', '2230501', '1234', 'alumno', 0),
  ('Alumno Bloqueado', 'strike3', '1234', 'alumno', 3),
  ('Personal Cafetería', 'EMP-01', '1234', 'empleado', 0);

-- Catálogo inicial de productos
INSERT INTO productos (nombre, precio, categoria, stock, vendidos, recomendado, archivo_imagen) VALUES
  ('Mollete con queso', 25.00, 'Comida', 10, 44, TRUE, 'mollete.png'),
  ('Chilaquiles verdes', 45.00, 'Comida', 7, 49, TRUE, 'chilaquilesver.png'),
  ('Torta de jamón', 30.00, 'Comida', 8, 39, FALSE, 'torta.png'),
  ('Burrito de frijoles con queso', 22.00, 'Comida', 15, 35, FALSE, 'burritofri.png'),
  ('Sándwich de jamón y queso', 25.00, 'Comida', 14, 32, FALSE, 'sandwich.png'),
  ('Sincronizada sencilla', 20.00, 'Comida', 16, 28, FALSE, 'quesadilla.png'),
  ('Enchiladas rojas', 36.00, 'Comida', 9, 25, FALSE, 'chilaquilesroj.png'),

  ('Jugo de naranja', 18.00, 'Bebidas', 14, 60, FALSE, 'jugonar.png'),
  ('Agua natural', 15.00, 'Bebidas', 20, 55, FALSE, 'agua.png'),
  ('Agua botella 600ml', 12.00, 'Bebidas', 25, 58, FALSE, 'aguabot.png'),
  ('Agua de horchata', 15.00, 'Bebidas', 18, 41, FALSE, 'aguahor.png'),
  ('Agua de jamaica', 15.00, 'Bebidas', 18, 38, FALSE, 'aguajam.png'),
  ('Jugo de manzana', 14.00, 'Bebidas', 20, 30, FALSE, 'jugoman.png'),

  ('Papas preparadas', 28.00, 'Snacks', 9, 51, FALSE, 'papas.png'),
  ('Vaso de frutas', 22.00, 'Snacks', 15, 47, TRUE, 'vaso.png'),
  ('Barra de granola', 12.00, 'Snacks', 25, 43, FALSE, 'barra.png'),
  ('Cacahuates japoneses', 14.00, 'Snacks', 22, 46, FALSE, 'cacahuates.png'),
  ('Cacahuates enchilados', 14.00, 'Snacks', 22, 37, FALSE, 'cacahuatesenchi.png'),
  ('Galletas de chocolate', 15.00, 'Snacks', 20, 34, FALSE, 'galletas.png'),
  ('Yogurt con fruta', 18.00, 'Snacks', 12, 26, FALSE, 'yogurt.png');
  
  USE qreceso_db;

UPDATE productos SET nombre = 'Mollete con queso', precio = 25.00, categoria = 'Comida', stock = 10, vendidos = 44, recomendado = TRUE, archivo_imagen = 'mollete.png' WHERE id = 1;
UPDATE productos SET nombre = 'Chilaquiles verdes', precio = 45.00, categoria = 'Comida', stock = 7, vendidos = 49, recomendado = TRUE, archivo_imagen = 'chilaquilesver.png' WHERE id = 2;
UPDATE productos SET nombre = 'Torta de jamón', precio = 30.00, categoria = 'Comida', stock = 8, vendidos = 39, recomendado = FALSE, archivo_imagen = 'torta.png' WHERE id = 3;
UPDATE productos SET nombre = 'Burrito de frijoles con queso', precio = 22.00, categoria = 'Comida', stock = 15, vendidos = 35, recomendado = FALSE, archivo_imagen = 'burritofri.png' WHERE id = 4;
UPDATE productos SET nombre = 'Sándwich de jamón y queso', precio = 25.00, categoria = 'Comida', stock = 14, vendidos = 32, recomendado = FALSE, archivo_imagen = 'sandwich.png' WHERE id = 5;
UPDATE productos SET nombre = 'Sincronizada sencilla', precio = 20.00, categoria = 'Comida', stock = 16, vendidos = 28, recomendado = FALSE, archivo_imagen = 'quesadilla.png' WHERE id = 6;
UPDATE productos SET nombre = 'Enchiladas rojas', precio = 36.00, categoria = 'Comida', stock = 9, vendidos = 25, recomendado = FALSE, archivo_imagen = 'chilaquilesroj.png' WHERE id = 7;

UPDATE productos SET nombre = 'Jugo de naranja', precio = 18.00, categoria = 'Bebidas', stock = 14, vendidos = 60, recomendado = FALSE, archivo_imagen = 'jugonar.png' WHERE id = 8;
UPDATE productos SET nombre = 'Agua natural', precio = 15.00, categoria = 'Bebidas', stock = 20, vendidos = 55, recomendado = FALSE, archivo_imagen = 'agua.png' WHERE id = 9;
UPDATE productos SET nombre = 'Agua botella 600ml', precio = 12.00, categoria = 'Bebidas', stock = 25, vendidos = 58, recomendado = FALSE, archivo_imagen = 'aguabot.png' WHERE id = 10;
UPDATE productos SET nombre = 'Agua de horchata', precio = 15.00, categoria = 'Bebidas', stock = 18, vendidos = 41, recomendado = FALSE, archivo_imagen = 'aguahor.png' WHERE id = 11;
UPDATE productos SET nombre = 'Agua de jamaica', precio = 15.00, categoria = 'Bebidas', stock = 18, vendidos = 38, recomendado = FALSE, archivo_imagen = 'aguajam.png' WHERE id = 12;
UPDATE productos SET nombre = 'Jugo de manzana', precio = 14.00, categoria = 'Bebidas', stock = 20, vendidos = 30, recomendado = FALSE, archivo_imagen = 'jugoman.png' WHERE id = 13;

UPDATE productos SET nombre = 'Papas preparadas', precio = 28.00, categoria = 'Snacks', stock = 9, vendidos = 51, recomendado = FALSE, archivo_imagen = 'papas.png' WHERE id = 14;
UPDATE productos SET nombre = 'Vaso de frutas', precio = 22.00, categoria = 'Snacks', stock = 15, vendidos = 47, recomendado = TRUE, archivo_imagen = 'vaso.png' WHERE id = 15;
UPDATE productos SET nombre = 'Barra de granola', precio = 12.00, categoria = 'Snacks', stock = 25, vendidos = 43, recomendado = FALSE, archivo_imagen = 'barra.png' WHERE id = 16;
UPDATE productos SET nombre = 'Cacahuates japoneses', precio = 14.00, categoria = 'Snacks', stock = 22, vendidos = 46, recomendado = FALSE, archivo_imagen = 'cacahuates.png' WHERE id = 17;
UPDATE productos SET nombre = 'Cacahuates enchilados', precio = 14.00, categoria = 'Snacks', stock = 22, vendidos = 37, recomendado = FALSE, archivo_imagen = 'cacahuatesenchi.png' WHERE id = 18;
UPDATE productos SET nombre = 'Galletas de chocolate', precio = 15.00, categoria = 'Snacks', stock = 20, vendidos = 34, recomendado = FALSE, archivo_imagen = 'galletas.png' WHERE id = 19;
UPDATE productos SET nombre = 'Yogurt con fruta', precio = 18.00, categoria = 'Snacks', stock = 12, vendidos = 26, recomendado = FALSE, archivo_imagen = 'yogurt.png' WHERE id = 20;

SELECT id, nombre, archivo_imagen FROM productos;

-- Pedido inicial idéntico al PED-101 de tu App.tsx
INSERT INTO pedidos (folio, codigo_qr, usuario_id, estado, total) VALUES
  ('PED-101', 'CAF-701', 1, 'Listo', 43.00);

INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario) VALUES
  (1, 1, 1, 25.00),
  (1, 8, 1, 18.00);
  
  SHOW TABLES FROM qreceso_db;
SELECT * FROM qreceso_db.productos;