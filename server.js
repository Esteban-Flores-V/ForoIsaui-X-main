const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;
const multer = require('multer');
const fs = require('fs');

const dataManager = require('./dataManager'); // ajustá el nombre si es distinto
// ====== CONFIGURACIÓN DE MULTER ======
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = 'uploads/';
    if (!fs.existsSync(uploadPath)) fs.mkdirSync(uploadPath);
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

// ====== MIDDLEWARE ======
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static('public')); // donde esté tu frontend
app.use('/uploads', express.static('uploads')); // servir las imágenes públicamente

// ====== ENDPOINT PARA SUBIR IMAGEN ======
app.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No se recibió ninguna imagen' });
  }
  res.json({ imageUrl: `/uploads/${req.file.filename}` });
});

// ====== EJEMPLOS DE TUS RUTAS EXISTENTES ======
app.get('/api/posts', (req, res) => {
  const posts = dataManager.getAllPosts();
  res.json(posts);
});

app.post('/api/posts', (req, res) => {
  const newPost = req.body;
  dataManager.addPost(newPost);
  res.status(201).json({ message: 'Post agregado correctamente' });
});



// ===== CONFIGURACIÓN =====
const CONFIG = {
    MAX_JSON_SIZE: '10mb',
    UPLOAD_DIR: path.join(__dirname, 'uploads'),
    MAX_FILE_SIZE: 5 * 1024 * 1024 // 5MB
};

// ===== MIDDLEWARES BÁSICOS =====

// CORS simplificado
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    next();
});

// Body parsing
app.use(bodyParser.json({ limit: CONFIG.MAX_JSON_SIZE }));
app.use(bodyParser.urlencoded({ extended: true, limit: CONFIG.MAX_JSON_SIZE }));

// Servir archivos estáticos
app.use(express.static('.'));
app.use('/uploads', express.static(CONFIG.UPLOAD_DIR));

// ===== MIDDLEWARES PERSONALIZADOS =====

// Logging
app.use((req, res, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.path}`);
    next();
});

// ===== RUTAS DE LA API =====

/**
 * @route GET /posts
 * @desc Obtener todos los posts
 * @access Público
 */
app.get('/posts', async (req, res) => {
    try {
        console.log('📡 GET /posts solicitado');
        const posts = await dataManager.getPosts();
        
        console.log(`✅ Enviando ${posts.length} posts`);
        
        res.json(posts);
        
    } catch (error) {
        console.error('❌ Error en GET /posts:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error interno del servidor',
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * @route POST /posts
 * @desc Crear nuevo post
 * @access Público
 */
app.post('/posts', async (req, res) => {
    try {
        console.log('📨 POST /posts recibido');
        
        const { titulo, autor, categoria, contenido, multimedia } = req.body;
        
        // Validaciones básicas
        if (!titulo || !titulo.trim()) {
            return res.status(400).json({ 
                success: false, 
                error: 'El título es requerido' 
            });
        }
        
        if (!contenido || !contenido.trim()) {
            return res.status(400).json({ 
                success: false, 
                error: 'El contenido es requerido' 
            });
        }
        
        if (titulo.trim().length < 3) {
            return res.status(400).json({ 
                success: false, 
                error: 'El título debe tener al menos 3 caracteres' 
            });
        }
        
        if (contenido.trim().length < 10) {
            return res.status(400).json({ 
                success: false, 
                error: 'El contenido debe tener al menos 10 caracteres' 
            });
        }

        // Validar multimedia si se proporciona
        if (multimedia) {
            try {
                dataManager.validateMedia(multimedia);
            } catch (mediaError) {
                return res.status(400).json({
                    success: false,
                    error: `Error en multimedia: ${mediaError.message}`
                });
            }
        }

        const postData = {
            titulo: titulo.trim(),
            autor: (autor || 'Usuario Anónimo').trim(),
            categoria: (categoria || 'General').trim(),
            contenido: contenido.trim(),
            multimedia: multimedia || []
        };
        
        const nuevoPost = await dataManager.addPost(postData);
        
        console.log('✅ Nuevo post creado:', {
            id: nuevoPost.id,
            titulo: nuevoPost.titulo,
            autor: nuevoPost.autor,
            multimedia: nuevoPost.multimedia?.length || 0
        });
        
        res.status(201).json({
            success: true,
            data: {
                post: nuevoPost,
                message: 'Post publicado exitosamente'
            },
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Error en POST /posts:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error al publicar el post',
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * @route POST /posts/:id/reply
 * @desc Agregar respuesta a un post
 * @access Público
 */
app.post('/posts/:id/reply', async (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        
        if (isNaN(postId) || postId <= 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'ID de post inválido' 
            });
        }
        
        console.log(`📨 POST /posts/${postId}/reply recibido`);
        
        const { autor, contenido, multimedia } = req.body;
        
        // Validaciones
        if (!autor || !autor.trim()) {
            return res.status(400).json({ 
                success: false, 
                error: 'El autor es requerido' 
            });
        }
        
        if (!contenido || !contenido.trim()) {
            return res.status(400).json({ 
                success: false, 
                error: 'El contenido de la respuesta es requerido' 
            });
        }
        
        if (autor.trim().length < 2) {
            return res.status(400).json({ 
                success: false, 
                error: 'El autor debe tener al menos 2 caracteres' 
            });
        }
        
        if (contenido.trim().length < 5) {
            return res.status(400).json({ 
                success: false, 
                error: 'La respuesta debe tener al menos 5 caracteres' 
            });
        }

        // Validar multimedia si se proporciona
        if (multimedia) {
            try {
                dataManager.validateMedia(multimedia);
            } catch (mediaError) {
                return res.status(400).json({
                    success: false,
                    error: `Error en multimedia: ${mediaError.message}`
                });
            }
        }

        const nuevaRespuesta = await dataManager.addReply(postId, {
            autor: autor.trim(),
            contenido: contenido.trim(),
            multimedia: multimedia || []
        });
        
        if (!nuevaRespuesta) {
            return res.status(404).json({ 
                success: false, 
                error: 'Post no encontrado' 
            });
        }
        
        console.log('✅ Nueva respuesta agregada:', {
            id: nuevaRespuesta.id,
            postId: postId,
            autor: nuevaRespuesta.autor,
            multimedia: nuevaRespuesta.multimedia?.length || 0
        });
        
        res.status(201).json({
            success: true,
            data: {
                reply: nuevaRespuesta,
                message: 'Respuesta publicada exitosamente'
            },
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Error en POST /posts/:id/reply:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error al publicar la respuesta',
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * @route POST /posts/:id/vote
 * @desc Votar un post
 * @access Público
 */
app.post('/posts/:id/vote', async (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        
        if (isNaN(postId) || postId <= 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'ID de post inválido' 
            });
        }
        
        const { tipo, usuario } = req.body;
        
        if (!usuario) {
            return res.status(400).json({ 
                success: false, 
                error: 'Usuario no identificado' 
            });
        }
        
        if (!['up', 'down'].includes(tipo)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Tipo de voto inválido. Use "up" o "down"' 
            });
        }
        
        const resultado = await dataManager.votePost(postId, usuario, tipo);
        
        if (!resultado) {
            return res.status(404).json({ 
                success: false, 
                error: 'Post no encontrado' 
            });
        }
        
        console.log(`✅ Voto procesado en post ${postId}: ${resultado.accion} - Nuevos votos: ${resultado.nuevosVotos}`);
        
        res.json({
            success: true,
            data: {
                nuevosVotos: resultado.nuevosVotos,
                accion: resultado.accion,
                votoActual: resultado.votoActual,
                message: 'Voto registrado correctamente'
            },
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Error en POST /posts/:id/vote:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error al procesar el voto',
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * @route POST /posts/:postId/replies/:replyId/vote
 * @desc Votar una respuesta
 * @access Público
 */
app.post('/posts/:postId/replies/:replyId/vote', async (req, res) => {
    try {
        const postId = parseInt(req.params.postId);
        const replyId = parseInt(req.params.replyId);
        
        console.log(`📨 POST /posts/${postId}/replies/${replyId}/vote recibido:`, req.body);
        
        if (isNaN(postId) || postId <= 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'ID de post inválido' 
            });
        }
        
        if (isNaN(replyId) || replyId <= 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'ID de respuesta inválido' 
            });
        }
        
        const { tipo, usuario } = req.body;
        
        if (!usuario) {
            return res.status(400).json({ 
                success: false, 
                error: 'Usuario no identificado' 
            });
        }
        
        if (!['up', 'down'].includes(tipo)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Tipo de voto inválido. Use "up" o "down"' 
            });
        }
        
        // Usar la función voteReply del dataManager
        const nuevosVotos = await dataManager.voteReply(postId, replyId, usuario, tipo);
        
        console.log(`✅ Voto procesado en respuesta ${replyId}: Nuevos votos: ${nuevosVotos}`);
        
        res.json({
            success: true,
            data: {
                nuevosVotos: nuevosVotos,
                message: 'Voto registrado correctamente'
            },
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Error en POST /posts/:postId/replies/:replyId/vote:', error);
        
        // Manejar diferentes tipos de errores
        if (error.message?.includes('no encontrado')) {
            return res.status(404).json({ 
                success: false, 
                error: error.message 
            });
        }
        
        if (error.message?.includes('inválido')) {
            return res.status(400).json({ 
                success: false, 
                error: error.message 
            });
        }
        
        res.status(500).json({ 
            success: false, 
            error: 'Error al procesar el voto en la respuesta',
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * @route GET /stats
 * @desc Obtener estadísticas del foro
 * @access Público
 */
app.get('/stats', async (req, res) => {
    try {
        const posts = await dataManager.getPosts();
        const hoy = new Date().toDateString();
        
        const stats = {
            totalPosts: posts.length,
            usuariosOnline: Math.floor(Math.random() * 50) + 20, // Simulado
            respuestasHoy: posts.reduce((total, post) => {
                const respuestasHoy = post.respuestas ? post.respuestas.filter(reply => 
                    new Date(reply.fecha).toDateString() === hoy
                ).length : 0;
                return total + respuestasHoy;
            }, 0),
            totalRespuestas: posts.reduce((total, post) => 
                total + (post.respuestas ? post.respuestas.length : 0), 0
            ),
            totalMultimedia: posts.reduce((total, post) => {
                return total + (post.multimedia?.length || 0) + 
                       (post.respuestas?.reduce((replyTotal, reply) => 
                           replyTotal + (reply.multimedia?.length || 0), 0) || 0);
            }, 0),
            postsPorCategoria: posts.reduce((acc, post) => {
                acc[post.categoria] = (acc[post.categoria] || 0) + 1;
                return acc;
            }, {}),
            totalVotos: posts.reduce((total, post) => total + (post.votos || 0), 0)
        };
        
        res.json({
            success: true,
            data: stats,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Error en GET /stats:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error interno del servidor',
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * @route GET /health
 * @desc Verificar estado del servidor
 * @access Público
 */
app.get('/health', async (req, res) => {
    try {
        // Verificar que el dataManager esté funcionando
        const posts = await dataManager.getPosts();
        
        const healthInfo = {
            status: 'OK',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            postsCount: posts.length,
            environment: process.env.NODE_ENV || 'development'
        };
        
        res.json({
            success: true,
            data: healthInfo,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Health check failed:', error);
        res.status(503).json({ 
            success: false, 
            error: 'Service Unhealthy',
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * @route GET /posts/:id
 * @desc Obtener un post específico
 * @access Público
 */
app.get('/posts/:id', async (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        
        if (isNaN(postId) || postId <= 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'ID de post inválido' 
            });
        }
        
        const post = await dataManager.getPostById(postId);
        
        if (!post) {
            return res.status(404).json({ 
                success: false, 
                error: 'Post no encontrado' 
            });
        }
        
        res.json({
            success: true,
            data: post,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Error en GET /posts/:id:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Error al obtener el post',
            timestamp: new Date().toISOString()
        });
    }
});

/**
 * @route GET /test
 * @desc Endpoint de prueba
 * @access Público
 */
app.get('/test', (req, res) => {
    res.json({ 
        success: true, 
        message: 'Servidor funcionando correctamente',
        timestamp: new Date().toISOString()
    });
});

// ===== RUTAS DE LA APLICACIÓN WEB =====

/**
 * @route GET /
 * @desc Servir la aplicación web
 * @access Público
 */
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ===== MANEJO DE RUTAS NO ENCONTRADAS =====
app.use('*', (req, res) => {
    res.status(404).json({ 
        success: false, 
        error: `Ruta no encontrada: ${req.originalUrl}`,
        timestamp: new Date().toISOString()
    });
});

// ===== MANEJADOR GLOBAL DE ERRORES =====
app.use((error, req, res, next) => {
    console.error('❌ Error global no manejado:', error);
    
    res.status(500).json({ 
        success: false, 
        error: 'Error interno del servidor',
        timestamp: new Date().toISOString()
    });
});

// ===== INICIALIZACIÓN DEL SERVIDOR =====
const server = app.listen(port, '0.0.0.0', () => {
    console.log(`=================================`);
    console.log(`🚀 Foro ISAUI ejecutándose`);
    console.log(`📍 http://localhost:${port}`);
    console.log(`🌍 http://0.0.0.0:${port}`);
    console.log(`⚙️  Entorno: ${process.env.NODE_ENV || 'development'}`);
    console.log(`💾 Sistema de persistencia activado`);
    console.log(`📁 Datos guardados en: foro_data.json`);
    console.log(`🖼️  Sistema multimedia activado`);
    console.log(`=================================`);
});

module.exports = { app, server };