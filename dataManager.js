const fs = require('fs').promises;
const path = require('path');

// Constantes de configuración
const DATA_FILE = path.join(__dirname, 'foro_data.json');
const INITIAL_IDS = {
    POST: 4,
    REPLY: 4
};

// Configuración de multimedia
const MEDIA_CONFIG = {
    MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
    ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    ALLOWED_VIDEO_TYPES: ['video/mp4', 'video/webm', 'video/ogg'],
    UPLOAD_DIR: path.join(__dirname, 'uploads')
};

// Datos por defecto con estructura mejorada
const defaultData = {
    posts: [
        {
            id: 1,
            titulo: 'Bienvenidos al Foro Estudiantil ISAUI',
            autor: 'Administración ISAUI',
            categoria: 'General',
            contenido: '¡Bienvenidos al foro oficial del Instituto Superior Arturo Umberto Illia! Este espacio está diseñado para que los estudiantes puedan compartir dudas, recursos y conectarse entre sí.',
            fecha: new Date().toISOString(),
            votos: 25,
            votosUsuarios: {},
            multimedia: [],
            respuestas: [
                {
                    id: 1,
                    autor: 'Ana López',
                    contenido: 'Excelente iniciativa, gracias por crear este espacio de comunidad.',
                    fecha: new Date().toISOString(),
                    votos: 8,
                    votosUsuarios: {},
                    multimedia: []
                },
                {
                    id: 2,
                    autor: 'Carlos Rodríguez',
                    contenido: '¿Habrá categorías específicas para cada carrera?',
                    fecha: new Date().toISOString(),
                    votos: 5,
                    votosUsuarios: {},
                    multimedia: []
                }
            ]
        },
        {
            id: 2,
            titulo: 'Consulta sobre horarios de biblioteca',
            autor: 'María González',
            categoria: 'Académico',
            contenido: '¿Alguien sabe si la biblioteca extiende su horario durante época de exámenes? Me sería de mucha ayuda para estudiar.',
            fecha: new Date().toISOString(),
            votos: 12,
            votosUsuarios: {},
            multimedia: [],
            respuestas: [
                {
                    id: 3,
                    autor: 'Biblioteca ISAUI',
                    contenido: 'Sí, durante período de exámenes extendemos el horario hasta las 22:00 hs de lunes a viernes.',
                    fecha: new Date().toISOString(),
                    votos: 15,
                    votosUsuarios: {},
                    multimedia: []
                }
            ]
        },
        {
            id: 3,
            titulo: 'Organización de equipo para torneo de fútbol',
            autor: 'Javier Méndez',
            categoria: 'Deportes',
            contenido: 'Estamos formando equipos para el torneo interinstitucional de fútbol. ¡Inscríbanse! Necesitamos jugadores para todas las posiciones.',
            fecha: new Date().toISOString(),
            votos: 18,
            votosUsuarios: {},
            multimedia: [],
            respuestas: []
        }
    ],
    nextPostId: INITIAL_IDS.POST,
    nextReplyId: INITIAL_IDS.REPLY
};

// Tipos de votos
const VOTE_TYPES = {
    UP: 'up',
    DOWN: 'down'
};

// Tipos de multimedia
const MEDIA_TYPES = {
    IMAGE: 'image',
    VIDEO: 'video',
    GIF: 'gif'
};

// Categorías válidas
const VALID_CATEGORIES = [
    'General',
    'Desarrollo de Software', 
    'Diseño de Espacios',
    'Guía de Trekking y Montaña',
    'Enfermería',
    'Turismo'
];

// ===== VALIDACIONES =====
class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ValidationError';
    }
}

function validatePost(post) {
    if (!post.titulo || post.titulo.trim().length < 3) {
        throw new ValidationError('El título debe tener al menos 3 caracteres');
    }
    
    if (!post.autor || post.autor.trim().length < 2) {
        throw new ValidationError('El autor es requerido');
    }
    
    if (!post.contenido || post.contenido.trim().length < 10) {
        throw new ValidationError('El contenido debe tener al menos 10 caracteres');
    }
    
    if (!VALID_CATEGORIES.includes(post.categoria)) {
        throw new ValidationError(`Categoría inválida. Las categorías válidas son: ${VALID_CATEGORIES.join(', ')}`);
    }
}

function validateReply(reply) {
    if (!reply.autor || reply.autor.trim().length < 2) {
        throw new ValidationError('El autor de la respuesta es requerido');
    }
    
    if (!reply.contenido || reply.contenido.trim().length < 5) {
        throw new ValidationError('La respuesta debe tener al menos 5 caracteres');
    }
}

function validateVoteType(voteType) {
    if (![VOTE_TYPES.UP, VOTE_TYPES.DOWN].includes(voteType)) {
        throw new ValidationError('Tipo de voto inválido. Use "up" o "down"');
    }
}

// ===== FUNCIÓN VALIDATE MEDIA CORREGIDA =====
function validateMedia(media) {
    if (!media || !Array.isArray(media)) {
        throw new ValidationError('Los datos de multimedia deben ser un array');
    }
    
    if (media.length > 5) {
        throw new ValidationError('Máximo 5 archivos multimedia por publicación');
    }
    
    for (const item of media) {
        if (!item.type || !item.url) {
            throw new ValidationError('Cada elemento multimedia debe tener tipo y URL');
        }
        
        if (!Object.values(MEDIA_TYPES).includes(item.type)) {
            throw new ValidationError(`Tipo de multimedia inválido: ${item.type}`);
        }
        
        if (item.caption && item.caption.length > 200) {
            throw new ValidationError('El pie de foto no puede tener más de 200 caracteres');
        }
        
        // Validar URL básica
        if (typeof item.url !== 'string' || item.url.trim().length === 0) {
            throw new ValidationError('URL de multimedia inválida');
        }
    }
}

// ===== GESTIÓN DE DATOS =====
class DataManager {
    constructor() {
        this.data = null;
    }

    async loadData() {
        try {
            const data = await fs.readFile(DATA_FILE, 'utf8');
            console.log('📁 Datos cargados desde archivo');
            this.data = JSON.parse(data);
            return this.data;
        } catch (error) {
            if (error.code === 'ENOENT') {
                console.log('📁 Creando archivo de datos por primera vez...');
                await this.saveData(defaultData);
                this.data = defaultData;
                return this.data;
            }
            throw new Error(`Error cargando datos: ${error.message}`);
        }
    }

    async saveData(data) {
        try {
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
            console.log('💾 Datos guardados correctamente');
            this.data = data;
            return true;
        } catch (error) {
            console.error('❌ Error guardando datos:', error);
            throw new Error(`Error guardando datos: ${error.message}`);
        }
    }

    async ensureDataLoaded() {
        if (!this.data) {
            await this.loadData();
        }
        return this.data;
    }
}

const dataManager = new DataManager();

// ===== OPERACIONES DEL FORO =====

/**
 * Obtener todos los posts ordenados por fecha (más recientes primero)
 */
async function getPosts() {
    const data = await dataManager.ensureDataLoaded();
    return data.posts.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
}

/**
 * Obtener un post específico por ID
 */
async function getPostById(postId) {
    const data = await dataManager.ensureDataLoaded();
    return data.posts.find(p => p.id === postId);
}

/**
 * Agregar nuevo post
 */
async function addPost(post) {
    validatePost(post);
    
    const data = await dataManager.ensureDataLoaded();
    
    const newPost = {
        id: data.nextPostId++,
        titulo: post.titulo.trim(),
        autor: post.autor.trim(),
        categoria: post.categoria,
        contenido: post.contenido.trim(),
        fecha: new Date().toISOString(),
        votos: 0,
        votosUsuarios: {},
        multimedia: post.multimedia || [],
        respuestas: []
    };
    
    data.posts.unshift(newPost);
    await dataManager.saveData(data);
    
    console.log(`✅ Nuevo post creado: "${newPost.titulo}" por ${newPost.autor}`);
    return newPost;
}

/**
 * Agregar respuesta a un post
 */
async function addReply(postId, reply) {
    validateReply(reply);
    
    const data = await dataManager.ensureDataLoaded();
    const postIndex = data.posts.findIndex(p => p.id === postId);
    
    if (postIndex === -1) {
        throw new ValidationError('Post no encontrado');
    }
    
    const newReply = {
        id: data.nextReplyId++,
        autor: reply.autor.trim(),
        contenido: reply.contenido.trim(),
        fecha: new Date().toISOString(),
        votos: 0,
        votosUsuarios: {},
        multimedia: reply.multimedia || []
    };
    
    // Inicializar array de respuestas si no existe
    if (!data.posts[postIndex].respuestas) {
        data.posts[postIndex].respuestas = [];
    }
    
    data.posts[postIndex].respuestas.push(newReply);
    await dataManager.saveData(data);
    
    console.log(`✅ Nueva respuesta agregada al post ${postId} por ${newReply.autor}`);
    return newReply;
}

// ===== SISTEMA DE VOTOS MEJORADO =====

/**
 * Manejar voto en un post
 */
async function votePost(postId, userId, voteType) {
    validateVoteType(voteType);
    
    if (!userId) {
        throw new ValidationError('ID de usuario requerido');
    }
    
    const data = await dataManager.ensureDataLoaded();
    const post = data.posts.find(p => p.id === postId);
    
    if (!post) {
        throw new ValidationError('Post no encontrado');
    }
    
    // Inicializar estructura de votos si no existe
    if (!post.votosUsuarios) {
        post.votosUsuarios = {};
    }
    
    const votoAnterior = post.votosUsuarios[userId];
    let accion = '';
    let votoActual = null;
    
    // Lógica de votos
    if (votoAnterior === voteType) {
        // Eliminar voto si es el mismo
        delete post.votosUsuarios[userId];
        post.votos += (voteType === VOTE_TYPES.UP) ? -1 : 1;
        accion = 'eliminado';
    } else if (votoAnterior) {
        // Cambiar voto existente
        const cambio = (votoAnterior === VOTE_TYPES.DOWN && voteType === VOTE_TYPES.UP) ? 2 :
                      (votoAnterior === VOTE_TYPES.UP && voteType === VOTE_TYPES.DOWN) ? -2 : 0;
        post.votos += cambio;
        post.votosUsuarios[userId] = voteType;
        accion = 'cambiado';
        votoActual = voteType;
    } else {
        // Nuevo voto
        post.votos += (voteType === VOTE_TYPES.UP) ? 1 : -1;
        post.votosUsuarios[userId] = voteType;
        accion = 'nuevo';
        votoActual = voteType;
    }
    
    // Asegurar que los votos no sean negativos
    post.votos = Math.max(0, post.votos);
    
    await dataManager.saveData(data);
    
    console.log(`🗳️ Voto ${accion} en post ${postId} por usuario ${userId}`);
    return { 
        nuevosVotos: post.votos, 
        accion, 
        votoActual 
    };
}

/**
 * Votar una respuesta
 */
async function voteReply(postId, replyId, userId, voteType) {
    validateVoteType(voteType);
    
    if (!userId) {
        throw new ValidationError('ID de usuario requerido');
    }
    
    const data = await dataManager.ensureDataLoaded();
    const post = data.posts.find(p => p.id === postId);
    
    if (!post) {
        throw new ValidationError('Post no encontrado');
    }
    
    const reply = post.respuestas.find(r => r.id === replyId);
    if (!reply) {
        throw new ValidationError('Respuesta no encontrada');
    }
    
    // Inicializar estructura de votos si no existe
    if (!reply.votosUsuarios) {
        reply.votosUsuarios = {};
    }
    
    const votoAnterior = reply.votosUsuarios[userId];
    
    // Lógica de votos
    if (votoAnterior === voteType) {
        // Eliminar voto si es el mismo
        delete reply.votosUsuarios[userId];
        reply.votos += (voteType === VOTE_TYPES.UP) ? -1 : 1;
    } else if (votoAnterior) {
        // Cambiar voto existente
        const cambio = (votoAnterior === VOTE_TYPES.DOWN && voteType === VOTE_TYPES.UP) ? 2 :
                      (votoAnterior === VOTE_TYPES.UP && voteType === VOTE_TYPES.DOWN) ? -2 : 0;
        reply.votos += cambio;
        reply.votosUsuarios[userId] = voteType;
    } else {
        // Nuevo voto
        reply.votos += (voteType === VOTE_TYPES.UP) ? 1 : -1;
        reply.votosUsuarios[userId] = voteType;
    }
    
    // Asegurar que los votos no sean negativos
    reply.votos = Math.max(0, reply.votos);
    
    await dataManager.saveData(data);
    
    console.log(`🗳️ Voto en respuesta ${replyId} del post ${postId} por usuario ${userId}`);
    return reply.votos;
}

/**
 * Obtener estado de voto del usuario en un post
 */
async function getUserVoteStatus(postId, userId) {
    if (!userId) return null;
    
    const data = await dataManager.ensureDataLoaded();
    const post = data.posts.find(p => p.id === postId);
    
    if (!post || !post.votosUsuarios) return null;
    
    return post.votosUsuarios[userId] || null;
}

/**
 * Obtener estadísticas del foro
 */
async function getForumStats() {
    const posts = await getPosts();
    
    const stats = {
        totalPosts: posts.length,
        totalRespuestas: posts.reduce((acc, post) => acc + (post.respuestas?.length || 0), 0),
        totalVotos: posts.reduce((acc, post) => acc + post.votos, 0),
        postsPorCategoria: {},
        totalMultimedia: posts.reduce((acc, post) => {
            return acc + (post.multimedia?.length || 0) + 
                   post.respuestas.reduce((replyAcc, reply) => 
                       replyAcc + (reply.multimedia?.length || 0), 0);
        }, 0)
    };
    
    posts.forEach(post => {
        stats.postsPorCategoria[post.categoria] = (stats.postsPorCategoria[post.categoria] || 0) + 1;
    });
    
    return stats;
}

// ===== GESTIÓN DE MULTIMEDIA =====

/**
 * Validar archivo multimedia
 */
function validateMediaFile(file) {
    if (file.size > MEDIA_CONFIG.MAX_FILE_SIZE) {
        throw new ValidationError(`El archivo es demasiado grande. Máximo: ${MEDIA_CONFIG.MAX_FILE_SIZE / 1024 / 1024}MB`);
    }
    
    const isImage = MEDIA_CONFIG.ALLOWED_IMAGE_TYPES.includes(file.type);
    const isVideo = MEDIA_CONFIG.ALLOWED_VIDEO_TYPES.includes(file.type);
    
    if (!isImage && !isVideo) {
        throw new ValidationError('Tipo de archivo no permitido. Solo imágenes (JPEG, PNG, GIF, WebP) y videos (MP4, WebM, OGG)');
    }
    
    return {
        type: isImage ? MEDIA_TYPES.IMAGE : MEDIA_TYPES.VIDEO,
        valid: true
    };
}

/**
 * Crear objeto multimedia
 */
function createMediaItem(type, url, caption = '') {
    return {
        type,
        url,
        caption: caption.trim(),
        fecha: new Date().toISOString()
    };
}

/**
 * Agregar multimedia a un post
 */
async function addMediaToPost(postId, mediaItems) {
    validateMedia(mediaItems);
    
    const data = await dataManager.ensureDataLoaded();
    const post = data.posts.find(p => p.id === postId);
    
    if (!post) {
        throw new ValidationError('Post no encontrado');
    }
    
    if (!post.multimedia) {
        post.multimedia = [];
    }
    
    post.multimedia.push(...mediaItems);
    await dataManager.saveData(data);
    
    console.log(`🖼️ Multimedia agregada al post ${postId}`);
    return post.multimedia;
}

/**
 * Agregar multimedia a una respuesta
 */
async function addMediaToReply(postId, replyId, mediaItems) {
    validateMedia(mediaItems);
    
    const data = await dataManager.ensureDataLoaded();
    const post = data.posts.find(p => p.id === postId);
    
    if (!post) {
        throw new ValidationError('Post no encontrado');
    }
    
    const reply = post.respuestas.find(r => r.id === replyId);
    if (!reply) {
        throw new ValidationError('Respuesta no encontrada');
    }
    
    if (!reply.multimedia) {
        reply.multimedia = [];
    }
    
    reply.multimedia.push(...mediaItems);
    await dataManager.saveData(data);
    
    console.log(`🖼️ Multimedia agregada a la respuesta ${replyId}`);
    return reply.multimedia;
}

// ===== BACKUP Y MANTENIMIENTO =====

/**
 * Crear backup de los datos
 */
async function createBackup() {
    try {
        const backupFile = path.join(__dirname, 'backups', `foro_backup_${Date.now()}.json`);
        const data = await dataManager.ensureDataLoaded();
        
        await fs.mkdir(path.dirname(backupFile), { recursive: true });
        await fs.writeFile(backupFile, JSON.stringify(data, null, 2));
        
        console.log(`📦 Backup creado: ${backupFile}`);
        return backupFile;
    } catch (error) {
        console.error('❌ Error creando backup:', error);
        throw error;
    }
}

// Exportar funciones
module.exports = {
    // Operaciones básicas
    getPosts,
    getPostById,
    addPost,
    addReply,
    
    // Sistema de votos
    votePost,
    voteReply,
    getUserVoteStatus,
    
    // Gestión de multimedia
    validateMediaFile,
    validateMedia, // ¡AGREGADA ESTA FUNCIÓN!
    createMediaItem,
    addMediaToPost,
    addMediaToReply,
    
    // Utilidades
    getForumStats,
    createBackup,
    VALID_CATEGORIES,
    VOTE_TYPES,
    MEDIA_TYPES,
    MEDIA_CONFIG,
    
    // Errores
    ValidationError
};