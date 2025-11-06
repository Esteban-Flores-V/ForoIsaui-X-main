// ===== CONSTANTES Y CONFIGURACIÓN =====
const CONFIG = {
    API_BASE_URL: '',
    AVATAR_BASE_URL: 'https://ui-avatars.com/api/',
    MAX_TITLE_LENGTH: 100,
    MAX_CONTENT_LENGTH: 1000,
    MESSAGE_DISPLAY_TIME: 5000,
    ONLINE_USERS_UPDATE_INTERVAL: 30000,
    GIPHY_API_KEY: 'YOUR_GIPHY_API_KEY',
    MAX_MEDIA_PER_POST: 5,
    MAX_FILE_SIZE: 5 * 1024 * 1024 // 5MB
};

// ===== ESTADO GLOBAL =====
const STATE = {
    currentUser: null,
    posts: [],
    filters: {
        current: 'todos',
        categories: [
            'todos', 
            'general', 
            'desarrollo-software', 
            'diseño-espacios', 
            'guia-trekking-montaña', 
            'enfermeria', 
            'turismo'
        ]
    },
    currentMedia: {
        post: [],
        reply: {}
    },
    giphySearch: {
        currentQuery: '',
        currentOffset: 0,
        hasMore: true
    }
};

// ===== INICIALIZACIÓN =====
document.addEventListener('DOMContentLoaded', () => {
    console.log('=== Foro ISAUI: Inicializando ===');
    initializeApp();
});

async function initializeApp() {
    try {
        await loadUserSession();
        await loadPosts();
        setupEventListeners();
        loadStatistics();
        startBackgroundUpdates();
    } catch (error) {
        console.error('Error inicializando la aplicación:', error);
        showMessage('Error al inicializar la aplicación', 'error');
    }
}

// ===== GESTIÓN DE SESIÓN DE USUARIO =====
async function loadUserSession() {
    try {
        const savedUser = localStorage.getItem('isaui_current_user');
        if (savedUser) {
            STATE.currentUser = JSON.parse(savedUser);
            updateUserInterface();
        }
    } catch (error) {
        console.error('Error cargando sesión:', error);
        localStorage.removeItem('isaui_current_user');
    }
}

// ===== GESTIÓN DE POSTS =====
async function loadPosts() {
    try {
        showLoading(true);
        console.log('🔄 Cargando posts...');

        const response = await fetch('/posts');
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        STATE.posts = await response.json();
        console.log('📝 Posts cargados:', STATE.posts.length);

        displayPosts(STATE.posts);
        updatePostsCounter();

    } catch (error) {
        console.error('❌ Error cargando posts:', error);
        showMessage('No se pudieron cargar los posts. Verifica tu conexión.', 'error');
        loadSamplePosts();
    } finally {
        showLoading(false);
    }
}

function loadSamplePosts() {
    console.log('🔄 Cargando posts de ejemplo...');
    STATE.posts = [
        {
            id: 1,
            titulo: "Foro ISAUI - Modo Sin Conexión",
            autor: "Sistema",
            categoria: "General",
            contenido: "No se pudieron cargar los posts del servidor. Estás viendo datos de ejemplo.",
            fecha: new Date().toISOString(),
            votos: 1,
            votosUsuarios: {},
            multimedia: [],
            respuestas: [
                {
                    id: 1,
                    autor: "Usuario Ejemplo",
                    contenido: "Esta es una respuesta de ejemplo. Conecta a internet para ver los posts reales.",
                    fecha: new Date().toISOString(),
                    votos: 0,
                    votosUsuarios: {},
                    multimedia: []
                }
            ]
        }
    ];
    
    displayPosts(STATE.posts);
    updatePostsCounter();
}

function displayPosts(postsArray) {
    const postsList = document.getElementById('lista-posts');
    if (!postsList) return;

    if (postsArray.length === 0) {
        postsList.innerHTML = `
            <div class="empty-state">
                <h3>No hay posts disponibles</h3>
                <p>Sé el primero en crear un tema de discusión</p>
            </div>
        `;
        return;
    }

    postsList.innerHTML = postsArray.map(post => createPostElement(post)).join('');
}

function createPostElement(post) {
    const userVote = STATE.currentUser && post.votosUsuarios ? 
        post.votosUsuarios[STATE.currentUser.id] : null;
    
    const upVoteClass = userVote === 'up' ? 'voto-activo' : '';
    const downVoteClass = userVote === 'down' ? 'voto-activo' : '';

    const hasReplies = post.respuestas && post.respuestas.length > 0;
    const repliesHTML = hasReplies ? createRepliesHTML(post) : '';
    
    const mediaHTML = createMediaHTML(post.multimedia, 'post');

    return `
        <div class="post-card" data-post-id="${post.id}">
            <div class="post-header">
                <h3 class="post-title">${escapeHtml(post.titulo)}</h3>
                <span class="post-category ${post.categoria.toLowerCase().replace(/\s+/g, '-')}">
                    ${post.categoria}
                </span>
            </div>
            
            <div class="post-content">
                <p>${escapeHtml(post.contenido)}</p>
                ${mediaHTML}
            </div>
            
            <div class="post-meta">
                <div class="post-author">
                    <span class="author-avatar">${getUserAvatar(post.autor)}</span>
                    <strong>${escapeHtml(post.autor)}</strong>
                </div>
                <div class="post-date">
                    ${formatDate(post.fecha)}
                </div>
                <div class="post-stats">
                    <span class="votes">${post.votos || 0} votos</span>
                    <span class="replies">${post.respuestas ? post.respuestas.length : 0} respuestas</span>
                    ${post.multimedia && post.multimedia.length > 0 ? 
                        `<span class="media-count">${post.multimedia.length} archivos</span>` : ''}
                </div>
            </div>
            
            <div class="post-actions">
                <button class="btn-vote ${upVoteClass}" 
                        onclick="votePost(${post.id}, 'up')" 
                        title="Me gusta" 
                        ${!STATE.currentUser ? 'disabled' : ''}>
                    ▲ ${userVote === 'up' ? '✓' : ''}
                </button>
                <span class="vote-count">${post.votos || 0}</span>
                <button class="btn-vote ${downVoteClass}" 
                        onclick="votePost(${post.id}, 'down')" 
                        title="No me gusta" 
                        ${!STATE.currentUser ? 'disabled' : ''}>
                    ▼ ${userVote === 'down' ? '✓' : ''}
                </button>
                <button class="btn-reply" 
                        onclick="toggleReplyForm(${post.id})" 
                        ${!STATE.currentUser ? 'disabled' : ''}>
                    💬 Responder
                </button>
                ${STATE.currentUser ? `
                <button class="btn-save" 
                        onclick="savePost(${post.id})" 
                        title="Guardar post">
                    💾 Guardar
                </button>
                ` : ''}
            </div>
            
            <div id="reply-form-${post.id}" class="reply-form" style="display: none;">
                <h4>Responder al post</h4>
                <input type="text" 
                       id="reply-autor-${post.id}" 
                       placeholder="Tu nombre" 
                       value="${STATE.currentUser ? STATE.currentUser.nombre : ''}"
                       ${STATE.currentUser ? 'readonly' : ''}
                       required 
                       maxlength="50">
                <textarea id="reply-contenido-${post.id}" 
                         placeholder="Escribe tu respuesta..." 
                         required 
                         rows="4"
                         maxlength="${CONFIG.MAX_CONTENT_LENGTH}"></textarea>
                
                <!-- Sección multimedia para respuestas -->
                <div class="media-upload-section">
                    <div class="media-upload-buttons">
                        <button type="button" class="btn btn-media" onclick="triggerMediaUpload('reply', ${post.id})">
                            📷 Subir Imagen/Video
                        </button>
                        <button type="button" class="btn btn-giphy" onclick="openGiphyModal('reply', ${post.id})">
                            🎬 Buscar GIF
                        </button>
                    </div>
                    <div id="reply-media-preview-${post.id}" class="media-preview">
                        <!-- Vista previa de multimedia para esta respuesta -->
                    </div>
                </div>
                
                <div class="character-count" id="char-count-reply-${post.id}">
                    ${CONFIG.MAX_CONTENT_LENGTH} caracteres restantes
                </div>
                <div class="reply-actions">
                    <button type="button" class="btn-primary" onclick="submitReply(${post.id})">
                        Enviar Respuesta
                    </button>
                    <button type="button" class="btn-secondary" onclick="toggleReplyForm(${post.id})">
                        Cancelar
                    </button>
                </div>
            </div>
            
            ${repliesHTML}
        </div>
    `;
}

function createMediaHTML(mediaArray, type = 'post') {
    if (!mediaArray || mediaArray.length === 0) return '';
    
    return `
        <div class="media-preview" style="margin-top: 15px;">
            ${mediaArray.map(media => {
                if (media.type === 'image' || media.type === 'gif') {
                    return `
                        <div class="media-item">
                            <img src="${media.url}" alt="${media.caption || 'Imagen'}" 
                                 style="max-width: 100%; border-radius: 8px; cursor: pointer;"
                                 onclick="openMediaModal('${media.url}', '${media.type}')">
                            ${media.caption ? `<div class="media-caption">${escapeHtml(media.caption)}</div>` : ''}
                        </div>
                    `;
                } else if (media.type === 'video') {
                    return `
                        <div class="media-item">
                            <video controls style="max-width: 100%; border-radius: 8px;">
                                <source src="${media.url}" type="video/mp4">
                                Tu navegador no soporta el elemento video.
                            </video>
                            ${media.caption ? `<div class="media-caption">${escapeHtml(media.caption)}</div>` : ''}
                        </div>
                    `;
                }
                return '';
            }).join('')}
        </div>
    `;
}

function createRepliesHTML(post) {
    return `
        <div class="replies-list">
            <h4>Respuestas (${post.respuestas.length})</h4>
            ${post.respuestas.map(reply => {
                const userVoteReply = STATE.currentUser && reply.votosUsuarios ? 
                    reply.votosUsuarios[STATE.currentUser.id] : null;
                const upVoteClassReply = userVoteReply === 'up' ? 'voto-activo' : '';
                const downVoteClassReply = userVoteReply === 'down' ? 'voto-activo' : '';
                
                const replyMediaHTML = createMediaHTML(reply.multimedia, 'reply');
                
                return `
                <div class="reply-item">
                    <div class="reply-header">
                        <div class="reply-author">
                            <span class="author-avatar">${getUserAvatar(reply.autor)}</span>
                            <strong>${escapeHtml(reply.autor)}</strong>
                        </div>
                        <span class="reply-date">${formatDate(reply.fecha)}</span>
                    </div>
                    <div class="reply-content">
                        <p>${escapeHtml(reply.contenido)}</p>
                        ${replyMediaHTML}
                    </div>
                    <div class="reply-actions">
                        <button class="btn-vote-small ${upVoteClassReply}" 
                                onclick="voteReply(${post.id}, ${reply.id}, 'up')" 
                                ${!STATE.currentUser ? 'disabled' : ''}
                                title="Me gusta esta respuesta">
                            ▲
                        </button>
                        <span class="vote-count">${reply.votos || 0}</span>
                        <button class="btn-vote-small ${downVoteClassReply}" 
                                onclick="voteReply(${post.id}, ${reply.id}, 'down')" 
                                ${!STATE.currentUser ? 'disabled' : ''}
                                title="No me gusta esta respuesta">
                            ▼
                        </button>
                    </div>
                </div>
                `;
            }).join('')}
        </div>
    `;
}

// ===== SISTEMA DE MULTIMEDIA =====

function triggerMediaUpload(type, postId = null) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,video/*';
    input.multiple = true;
    input.style.display = 'none';
    
    input.addEventListener('change', (event) => {
        const files = Array.from(event.target.files);
        handleMediaFiles(files, type, postId);
        document.body.removeChild(input);
    });
    
    document.body.appendChild(input);
    input.click();
}

async function handleMediaFiles(files, type, postId = null) {
    if (!STATE.currentUser) {
        showMessage('Debes iniciar sesión para subir archivos', 'error');
        return;
    }

    const currentMedia = type === 'post' ? 
        STATE.currentMedia.post : 
        (STATE.currentMedia.reply[postId] || []);

    if (currentMedia.length + files.length > CONFIG.MAX_MEDIA_PER_POST) {
        showMessage(`Máximo ${CONFIG.MAX_MEDIA_PER_POST} archivos por publicación`, 'error');
        return;
    }

    for (const file of files) {
        if (file.size > CONFIG.MAX_FILE_SIZE) {
            showMessage(`El archivo ${file.name} es demasiado grande (máximo 5MB)`, 'error');
            continue;
        }

        try {
            // 🔹 Subida al servidor con fetch y FormData
            const formData = new FormData();
            formData.append('image', file);

            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                showMessage(`Error al subir ${file.name}`, 'error');
                continue;
            }

            const data = await response.json();

            // 🔹 Creamos el objeto multimedia con la URL real del servidor
            const mediaItem = {
                type: file.type.startsWith('image/') ? 'image' : 'video',
                url: data.imageUrl, // <-- esta URL funciona desde cualquier PC
                caption: '',
                id: Date.now() + Math.random()
            };

            // 🔹 Agregamos el archivo al estado y actualizamos la vista previa
            if (type === 'post') {
                STATE.currentMedia.post.push(mediaItem);
                updateMediaPreview('post');
            } else {
                if (!STATE.currentMedia.reply[postId]) {
                    STATE.currentMedia.reply[postId] = [];
                }
                STATE.currentMedia.reply[postId].push(mediaItem);
                updateMediaPreview('reply', postId);
            }

            showMessage(`Archivo ${file.name} subido correctamente`, 'success');
        } catch (error) {
            console.error('Error procesando archivo:', error);
            showMessage(`Error al procesar ${file.name}`, 'error');
        }
    }
}

function updateMediaPreview(type, postId = null) {
    const mediaArray = type === 'post' ? 
        STATE.currentMedia.post : 
        (STATE.currentMedia.reply[postId] || []);

    const previewId = type === 'post' ? 
        'post-media-preview' : 
        `reply-media-preview-${postId}`;

    const previewContainer = document.getElementById(previewId);
    if (!previewContainer) return;

    if (mediaArray.length === 0) {
        previewContainer.innerHTML = '';
        return;
    }

    previewContainer.innerHTML = mediaArray.map(media => `
        <div class="media-item">
            ${media.type === 'image' || media.type === 'gif' ? 
                `<img src="${media.url}" alt="Vista previa" style="height: 80px;">` :
                `<video src="${media.url}" style="height: 80px;" controls></video>`
            }
            <input type="text" 
                   placeholder="Pie de foto (opcional)" 
                   value="${media.caption || ''}"
                   onchange="updateMediaCaption('${type}', ${postId}, ${media.id}, this.value)"
                   style="font-size: 12px; padding: 4px; margin-top: 5px; width: 100%;">
            <button class="remove-media" 
                    onclick="removeMedia('${type}', ${postId}, ${media.id})">
                ×
            </button>
        </div>
    `).join('');
}

function updateMediaCaption(type, postId, mediaId, caption) {
    let mediaArray;
    
    if (type === 'post') {
        mediaArray = STATE.currentMedia.post;
    } else {
        mediaArray = STATE.currentMedia.reply[postId] || [];
    }
    
    const mediaItem = mediaArray.find(m => m.id === mediaId);
    if (mediaItem) {
        mediaItem.caption = caption;
    }
}

function removeMedia(type, postId, mediaId) {
    if (type === 'post') {
        STATE.currentMedia.post = STATE.currentMedia.post.filter(m => m.id !== mediaId);
        updateMediaPreview('post');
    } else {
        if (STATE.currentMedia.reply[postId]) {
            STATE.currentMedia.reply[postId] = STATE.currentMedia.reply[postId].filter(m => m.id !== mediaId);
            updateMediaPreview('reply', postId);
        }
    }
}

function clearMedia(type, postId = null) {
    if (type === 'post') {
        STATE.currentMedia.post = [];
        updateMediaPreview('post');
    } else {
        STATE.currentMedia.reply[postId] = [];
        updateMediaPreview('reply', postId);
    }
}

// ===== INTEGRACIÓN CON GIPHY =====

function openGiphyModal(type, postId = null) {
    if (!STATE.currentUser) {
        showMessage('Debes iniciar sesión para usar GIFs', 'error');
        return;
    }

    const modal = document.getElementById('giphy-modal');
    if (!modal) {
        createGiphyModal();
    }

    STATE.giphySearch.currentType = type;
    STATE.giphySearch.currentPostId = postId;
    STATE.giphySearch.currentOffset = 0;
    STATE.giphySearch.hasMore = true;

    document.getElementById('giphy-modal').style.display = 'flex';
    document.getElementById('giphy-search-input').value = '';
    
    searchGiphy('', true);
}

function createGiphyModal() {
    const modalHTML = `
        <div class="modal" id="giphy-modal">
            <div class="modal-content giphy-search-modal">
                <div class="modal-header">
                    <h2>🔍 Buscar GIFs en Giphy</h2>
                    <button class="close-btn" onclick="closeGiphyModal()">&times;</button>
                </div>
                <div class="giphy-search-container">
                    <input type="text" 
                           id="giphy-search-input" 
                           class="giphy-search-input" 
                           placeholder="Buscar GIFs..."
                           onkeypress="handleGiphySearch(event)">
                    <button class="btn btn-primary" onclick="searchGiphy()">Buscar</button>
                </div>
                <div id="giphy-results" class="giphy-results">
                    <!-- Resultados de GIFs -->
                </div>
                <div class="form-actions">
                    <button class="btn btn-secondary" onclick="closeGiphyModal()">Cancelar</button>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeGiphyModal() {
    document.getElementById('giphy-modal').style.display = 'none';
}

function handleGiphySearch(event) {
    if (event.key === 'Enter') {
        searchGiphy();
    }
}

async function searchGiphy(query = '', isTrending = false) {
    const searchInput = document.getElementById('giphy-search-input');
    const searchQuery = query || searchInput.value.trim();
    
    if (!searchQuery && !isTrending) {
        showMessage('Ingresa un término de búsqueda', 'error');
        return;
    }

    try {
        showGiphyLoading(true);
        
        const mockGifs = generateMockGifs(searchQuery, isTrending);
        
        displayGiphyResults(mockGifs);
        STATE.giphySearch.currentQuery = searchQuery;
        STATE.giphySearch.currentOffset += 20;
        
    } catch (error) {
        console.error('Error buscando GIFs:', error);
        showMessage('Error al buscar GIFs', 'error');
    } finally {
        showGiphyLoading(false);
    }
}

function generateMockGifs(query, isTrending) {
    const themes = isTrending ? ['funny', 'cats', 'dogs', 'reactions', 'memes'] : [query || 'trending'];
    const gifs = [];
    const count = 12;
    
    for (let i = 0; i < count; i++) {
        const theme = themes[Math.floor(Math.random() * themes.length)];
        gifs.push({
            id: `mock_gif_${i}`,
            images: {
                fixed_height: {
                    url: `https://via.placeholder.com/200x200/9933ff/ffffff?text=GIF+${theme}+${i+1}`
                }
            },
            title: `GIF de ${theme} ${i + 1}`
        });
    }
    
    return gifs;
}

function displayGiphyResults(gifs) {
    const resultsContainer = document.getElementById('giphy-results');
    
    if (!gifs || gifs.length === 0) {
        resultsContainer.innerHTML = '<p>No se encontraron GIFs</p>';
        return;
    }
    
    resultsContainer.innerHTML = gifs.map(gif => `
        <div class="gif-item" onclick="selectGif('${gif.images.fixed_height.url}', '${gif.title}')">
            <img src="${gif.images.fixed_height.url}" alt="${gif.title}">
        </div>
    `).join('');
}

function showGiphyLoading(show) {
    const resultsContainer = document.getElementById('giphy-results');
    if (!resultsContainer) return;
    
    if (show) {
        resultsContainer.innerHTML = '<div class="loading-indicator"><div class="spinner"></div><p>Buscando GIFs...</p></div>';
    }
}

function selectGif(gifUrl, title) {
    const type = STATE.giphySearch.currentType;
    const postId = STATE.giphySearch.currentPostId;
    
    const mediaItem = {
        type: 'gif',
        url: gifUrl,
        caption: title,
        id: Date.now() + Math.random()
    };
    
    if (type === 'post') {
        if (STATE.currentMedia.post.length >= CONFIG.MAX_MEDIA_PER_POST) {
            showMessage(`Máximo ${CONFIG.MAX_MEDIA_PER_POST} archivos por publicación`, 'error');
            return;
        }
        STATE.currentMedia.post.push(mediaItem);
        updateMediaPreview('post');
    } else {
        if (!STATE.currentMedia.reply[postId]) {
            STATE.currentMedia.reply[postId] = [];
        }
        if (STATE.currentMedia.reply[postId].length >= CONFIG.MAX_MEDIA_PER_POST) {
            showMessage(`Máximo ${CONFIG.MAX_MEDIA_PER_POST} archivos por publicación`, 'error');
            return;
        }
        STATE.currentMedia.reply[postId].push(mediaItem);
        updateMediaPreview('reply', postId);
    }
    
    closeGiphyModal();
    showMessage('GIF agregado correctamente', 'success');
}

// ===== MODAL PARA VER MULTIMEDIA =====
function openMediaModal(url, type) {
    const modalHTML = `
        <div class="modal" id="media-modal" style="display: flex;">
            <div class="modal-content" style="max-width: 90vw; max-height: 90vh;">
                <div class="modal-header">
                    <h2>Vista de ${type === 'image' || type === 'gif' ? 'Imagen' : 'Video'}</h2>
                    <button class="close-btn" onclick="closeMediaModal()">&times;</button>
                </div>
                <div style="text-align: center; padding: 20px;">
                    ${type === 'image' || type === 'gif' ? 
                        `<img src="${url}" style="max-width: 100%; max-height: 70vh; border-radius: 8px;">` :
                        `<video controls style="max-width: 100%; max-height: 70vh; border-radius: 8px;">
                            <source src="${url}" type="video/mp4">
                        </video>`
                    }
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function closeMediaModal() {
    const modal = document.getElementById('media-modal');
    if (modal) {
        modal.remove();
    }
}

// ===== FUNCIONES DE UTILIDAD =====

function getUserAvatar(username) {
    if (!username) return '👤';
    
    const userTypes = {
        'admin': '👑',
        'administración': '👑',
        'sistema': '🤖',
        'biblioteca': '📚',
        'profesor': '👨‍🏫',
        'estudiante': '👨‍🎓'
    };
    
    const lowerUsername = username.toLowerCase();
    
    for (const [key, emoji] of Object.entries(userTypes)) {
        if (lowerUsername.includes(key)) {
            return emoji;
        }
    }
    
    const firstLetter = username.charAt(0).toUpperCase();
    const letterEmojis = {
        'A': '😊', 'B': '😎', 'C': '🤓', 'D': '🧐', 'E': '😄',
        'F': '😃', 'G': '😁', 'H': '😆', 'I': '😅', 'J': '😂',
        'K': '🤣', 'L': '😊', 'M': '😇', 'N': '🙂', 'O': '🙃',
        'P': '😉', 'Q': '😌', 'R': '😍', 'S': '🥰', 'T': '😘',
        'U': '😗', 'V': '😙', 'W': '😚', 'X': '😋', 'Y': '😛',
        'Z': '😝'
    };
    
    return letterEmojis[firstLetter] || '👤';
}

function escapeHtml(text) {
    if (!text) return '';
    
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(isoString) {
    try {
        const date = new Date(isoString);
        if (isNaN(date.getTime())) {
            return 'Fecha inválida';
        }
        
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (diffMins < 1) {
            return 'Ahora mismo';
        }
        
        if (diffMins < 60) {
            return `Hace ${diffMins} minuto${diffMins > 1 ? 's' : ''}`;
        }
        
        if (diffHours < 24) {
            return `Hace ${diffHours} hora${diffHours > 1 ? 's' : ''}`;
        }
        
        if (diffDays < 7) {
            return `Hace ${diffDays} día${diffDays > 1 ? 's' : ''}`;
        }
        
        return date.toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
    } catch (error) {
        console.error('Error formateando fecha:', error);
        return 'Fecha desconocida';
    }
}

function generateUserId() {
    return `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function generateUserAvatar(username) {
    return `${CONFIG.AVATAR_BASE_URL}?name=${encodeURIComponent(username)}&background=002b5c&color=fff`;
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// ===== SISTEMA DE VOTOS =====
async function votePost(postId, voteType) {
    if (!STATE.currentUser) {
        showMessage('Debes iniciar sesión para votar', 'error');
        showLoginModal();
        return;
    }

    try {
        const response = await fetch(`/posts/${postId}/vote`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                tipo: voteType,
                usuario: STATE.currentUser.id
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        
        if (data.success) {
            if (data.accion !== 'sin_cambio') {
                showMessage(data.message, 'success');
                await loadPosts();
            }
        } else {
            showMessage(data.error, 'error');
        }
    } catch (error) {
        console.error('Error votando:', error);
        showMessage('Error al registrar el voto', 'error');
    }
}

async function voteReply(postId, replyId, voteType) {
    if (!STATE.currentUser) {
        showMessage('Debes iniciar sesión para votar', 'error');
        showLoginModal();
        return;
    }

    try {
        console.log(`🗳️ Intentando votar respuesta ${replyId} del post ${postId} con tipo: ${voteType}`);

        const response = await fetch(`/posts/${postId}/replies/${replyId}/vote`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                tipo: voteType,
                usuario: STATE.currentUser.id
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Error response:', errorText);
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        
        if (data.success) {
            showMessage('Voto registrado correctamente', 'success');
            await loadPosts();
        } else {
            showMessage(data.error || 'Error al votar', 'error');
        }
    } catch (error) {
        console.error('❌ Error votando respuesta:', error);
        showMessage('Error al registrar el voto: ' + error.message, 'error');
    }
}

// ===== GESTIÓN DE FORMULARIOS =====
async function submitPost(e) {
    e.preventDefault(); // Prevenir envío normal del formulario
    
    if (!STATE.currentUser) {
        showMessage('Debes iniciar sesión para publicar', 'error');
        showLoginModal();
        return;
    }

    const title = document.getElementById('thread-title').value.trim();
    const category = document.getElementById('thread-category').value;
    const content = document.getElementById('thread-content').value.trim();

    if (!validatePostForm(title, category, content)) {
        return;
    }

    try {
        const multimedia = STATE.currentMedia.post.map(media => ({
            type: media.type,
            url: media.url,
            caption: media.caption || ''
        }));

        const postData = {
            titulo: title,
            autor: STATE.currentUser.nombre,
            categoria: category,
            contenido: content,
            multimedia: multimedia
        };

        console.log('📤 Enviando post:', postData);

        const response = await fetch('/posts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(postData)
        });

        const data = await response.json();
        console.log('📥 Respuesta del servidor:', data);

        if (!response.ok) {
            throw new Error(data.error || `HTTP ${response.status}`);
        }

        if (data.success) {
            showMessage('¡Post publicado exitosamente!', 'success');
            document.getElementById('new-thread-form').reset();
            clearMedia('post');
            closeNewThreadModal();
            await loadPosts(); // Recargar los posts
        } else {
            showMessage(`Error: ${data.error}`, 'error');
        }

    } catch (error) {
        console.error('❌ Error enviando post:', error);
        showMessage('Error al publicar el post: ' + error.message, 'error');
    }
}

function validatePostForm(title, category, content) {
    if (!title || !category || !content) {
        showMessage('Por favor, completa todos los campos obligatorios', 'error');
        return false;
    }

    if (title.length < 5) {
        showMessage('El título debe tener al menos 5 caracteres', 'error');
        return false;
    }

    if (title.length > CONFIG.MAX_TITLE_LENGTH) {
        showMessage(`El título no puede tener más de ${CONFIG.MAX_TITLE_LENGTH} caracteres`, 'error');
        return false;
    }

    if (content.length < 10) {
        showMessage('El contenido debe tener al menos 10 caracteres', 'error');
        return false;
    }

    return true;
}

// ===== SISTEMA DE RESPUESTAS =====
function toggleReplyForm(postId) {
    if (!STATE.currentUser) {
        showMessage('Debes iniciar sesión para responder', 'error');
        showLoginModal();
        return;
    }

    const form = document.getElementById(`reply-form-${postId}`);
    if (!form) return;

    form.style.display = form.style.display === 'none' ? 'block' : 'none';
    
    if (form.style.display === 'block') {
        const textarea = document.getElementById(`reply-contenido-${postId}`);
        const charCount = document.getElementById(`char-count-reply-${postId}`);
        
        if (textarea && charCount) {
            textarea.addEventListener('input', () => {
                const remaining = CONFIG.MAX_CONTENT_LENGTH - textarea.value.length;
                charCount.textContent = `${remaining} caracteres restantes`;
                charCount.className = `character-count ${remaining < 50 ? 'warning' : ''}`;
            });
        }
    }
}

async function submitReply(postId) {
    if (!STATE.currentUser) {
        showMessage('Debes iniciar sesión para responder', 'error');
        showLoginModal();
        return;
    }

    const content = document.getElementById(`reply-contenido-${postId}`).value.trim();

    if (!content) {
        showMessage('Por favor, escribe tu respuesta', 'error');
        return;
    }

    if (content.length < 5) {
        showMessage('La respuesta debe tener al menos 5 caracteres', 'error');
        return;
    }

    try {
        const multimedia = (STATE.currentMedia.reply[postId] || []).map(media => ({
            type: media.type,
            url: media.url,
            caption: media.caption || ''
        }));

        const replyData = {
            autor: STATE.currentUser.nombre,
            contenido: content,
            multimedia: multimedia
        };

        console.log('📤 Enviando respuesta:', { postId, replyData });

        const response = await fetch(`/posts/${postId}/reply`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(replyData)
        });

        const data = await response.json();
        console.log('📥 Respuesta del servidor:', data);

        if (!response.ok) {
            throw new Error(data.error || `HTTP ${response.status}`);
        }

        if (data.success) {
            showMessage('¡Respuesta enviada exitosamente!', 'success');
            document.getElementById(`reply-contenido-${postId}`).value = '';
            clearMedia('reply', postId);
            toggleReplyForm(postId);
            await loadPosts(); // Recargar los posts
        } else {
            showMessage(`Error: ${data.error}`, 'error');
        }

    } catch (error) {
        console.error('❌ Error enviando respuesta:', error);
        showMessage('Error al enviar la respuesta: ' + error.message, 'error');
    }
}

// ===== AUTENTICACIÓN Y SESIÓN =====
function showLoginModal() {
    const modal = document.getElementById('login-modal');
    if (modal) {
        modal.style.display = 'flex';
        
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.reset();
        }
    }
}

function closeLoginModal() {
    const modal = document.getElementById('login-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function showNewThreadModal() {
    if (!STATE.currentUser) {
        showMessage('Debes iniciar sesión para crear un tema', 'error');
        showLoginModal();
        return;
    }

    const modal = document.getElementById('new-thread-modal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

function closeNewThreadModal() {
    const modal = document.getElementById('new-thread-modal');
    if (modal) {
        modal.style.display = 'none';
        const form = document.getElementById('new-thread-form');
        if (form) {
            form.reset();
        }
        clearMedia('post');
    }
}

async function handleLogin(e) {
    e.preventDefault();

    const nameInput = document.getElementById('login-name');
    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');

    if (!nameInput || !emailInput || !passwordInput) {
        console.error('❌ Elementos del formulario no encontrados');
        showMessage('Error en el formulario de registro', 'error');
        return;
    }

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();

    console.log('👤 Nombre:', name, '📧 Email:', email, '🔑 Password:', password ? '***' : 'vacío');

    if (!name || !email || !password) {
        showMessage('Por favor, completa todos los campos', 'error');
        return;
    }

    if (name.length < 2) {
        showMessage('El nombre debe tener al menos 2 caracteres', 'error');
        return;
    }

    if (name.length > 30) {
        showMessage('El nombre no puede tener más de 30 caracteres', 'error');
        return;
    }

    if (!isValidEmail(email)) {
        showMessage('Por favor, ingresa un email válido', 'error');
        return;
    }

    if (password.length < 6) {
        showMessage('La contraseña debe tener al menos 6 caracteres', 'error');
        return;
    }

    try {
        const userData = {
            id: generateUserId(),
            nombre: formatUserName(name),
            email: email,
            avatar: generateUserAvatar(name),
            fechaRegistro: new Date().toISOString()
        };

        console.log('👤 Datos de usuario creados:', userData);

        localStorage.setItem('isaui_current_user', JSON.stringify(userData));
        STATE.currentUser = userData;

        updateUserInterface();
        closeLoginModal();
        showMessage(`¡Bienvenido/a, ${userData.nombre}!`, 'success');

    } catch (error) {
        console.error('Error en registro:', error);
        showMessage('Error al registrarse', 'error');
    }
}

function formatUserName(name) {
    if (!name) return 'Usuario';
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

function isValidUserName(name) {
    if (!name || name.trim().length < 2) return false;
    const usernameRegex = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s._-]{2,30}$/;
    return usernameRegex.test(name);
}

function getSavedUsers() {
    try {
        return JSON.parse(localStorage.getItem('isaui_users') || '[]');
    } catch (error) {
        return [];
    }
}

function saveUserToHistory(userData) {
    try {
        const users = getSavedUsers();
        const existingUserIndex = users.findIndex(u => u.email === userData.email);
        if (existingUserIndex !== -1) {
            users[existingUserIndex] = userData;
        } else {
            users.push(userData);
        }
        
        const recentUsers = users.slice(-10);
        localStorage.setItem('isaui_users', JSON.stringify(recentUsers));
    } catch (error) {
        console.error('Error guardando usuario en historial:', error);
    }
}

function logout() {
    localStorage.removeItem('isaui_current_user');
    STATE.currentUser = null;
    updateUserInterface();
    showMessage('Sesión cerrada correctamente', 'success');
}

function updateUserInterface() {
    const loginBtn = document.getElementById('login-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const userInfo = document.getElementById('user-info');
    const newThreadBtn = document.getElementById('new-thread-btn');

    console.log('🔄 Actualizando interfaz de usuario. Usuario actual:', STATE.currentUser);

    if (STATE.currentUser) {
        if (loginBtn) loginBtn.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'block';
        if (userInfo) {
            userInfo.innerHTML = `
                <img src="${STATE.currentUser.avatar}" alt="${STATE.currentUser.nombre}" class="user-avatar">
                <span>Hola, ${STATE.currentUser.nombre}</span>
            `;
            userInfo.style.display = 'flex';
        }
        if (newThreadBtn) {
            newThreadBtn.textContent = 'Nuevo Tema';
            newThreadBtn.disabled = false;
        }
    } else {
        if (loginBtn) loginBtn.style.display = 'block';
        if (logoutBtn) logoutBtn.style.display = 'none';
        if (userInfo) userInfo.style.display = 'none';
        if (newThreadBtn) {
            newThreadBtn.textContent = 'Inicia sesión para publicar';
            newThreadBtn.disabled = true;
        }
    }
}

// ===== FILTRADO Y BÚSQUEDA =====
function filterPosts(filter) {
    let filteredPosts = STATE.posts;

    if (filter !== 'todos') {
        filteredPosts = STATE.posts.filter(post => {
            const categoryMap = {
                'general': 'General',
                'desarrollo-software': 'Desarrollo de Software',
                'diseño-espacios': 'Diseño de Espacios',
                'guia-trekking-montaña': 'Guía de Trekking y Montaña',
                'enfermeria': 'Enfermería',
                'turismo': 'Turismo'
            };
            
            const backendCategory = categoryMap[filter];
            return post.categoria === backendCategory;
        });
    }

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-filter') === filter);
    });

    STATE.filters.current = filter;
    displayPosts(filteredPosts);
}

// ===== UTILIDADES =====
function setupEventListeners() {
    const newThreadForm = document.getElementById('new-thread-form');
    const loginForm = document.getElementById('login-form');

    if (newThreadForm) {
        newThreadForm.addEventListener('submit', submitPost); // Cambiado aquí
    }

    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    setupModalEventListeners();
    
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const filter = btn.getAttribute('data-filter');
            filterPosts(filter);
        });
    });

    setupCharacterCounters();
}

function setupModalEventListeners() {
    const closeButtons = [
        ['close-modal', closeNewThreadModal],
        ['close-login-modal', closeLoginModal],
        ['cancel-thread', closeNewThreadModal],
        ['cancel-login', closeLoginModal]
    ];

    closeButtons.forEach(([id, handler]) => {
        const element = document.getElementById(id);
        if (element) {
            element.addEventListener('click', handler);
        }
    });

    const actionButtons = [
        ['login-btn', showLoginModal],
        ['logout-btn', logout],
        ['new-thread-btn', showNewThreadModal]
    ];

    actionButtons.forEach(([id, handler]) => {
        const element = document.getElementById(id);
        if (element) {
            element.addEventListener('click', handler);
        }
    });
}

function setupCharacterCounters() {
    const titleInput = document.getElementById('thread-title');
    const contentTextarea = document.getElementById('thread-content');

    if (titleInput) {
        titleInput.addEventListener('input', () => {
            const remaining = CONFIG.MAX_TITLE_LENGTH - titleInput.value.length;
        });
    }

    if (contentTextarea) {
        contentTextarea.addEventListener('input', () => {
            const remaining = CONFIG.MAX_CONTENT_LENGTH - contentTextarea.value.length;
        });
    }
}

function showMessage(message, type = 'info') {
    const alertContainer = document.getElementById('alert-container');
    if (!alertContainer) return;

    const messageDiv = document.createElement('div');
    messageDiv.className = `alert alert-${type}`;
    messageDiv.textContent = message;

    alertContainer.appendChild(messageDiv);

    setTimeout(() => {
        messageDiv.remove();
    }, CONFIG.MESSAGE_DISPLAY_TIME);
}

function showLoading(show) {
    const loading = document.getElementById('loading-indicator');
    if (loading) {
        loading.style.display = show ? 'block' : 'none';
    }
}

function updatePostsCounter() {
    const counter = document.getElementById('total-posts');
    if (counter) {
        counter.textContent = STATE.posts.length;
    }
}

// ===== ESTADÍSTICAS Y ACTUALIZACIONES =====
async function loadStatistics() {
    try {
        const response = await fetch('/stats');
        if (response.ok) {
            const stats = await response.json();
            updateStatisticsUI(stats);
        }
    } catch (error) {
        console.error('Error cargando estadísticas:', error);
    }
}

function updateStatisticsUI(stats) {
    const elements = {
        'total-posts': stats.totalPosts || STATE.posts.length,
        'usuarios-online': stats.usuariosOnline || 25,
        'respuestas-hoy': stats.respuestasHoy || 0,
        'total-multimedia': stats.totalMultimedia || 0
    };

    Object.keys(elements).forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = elements[id];
        }
    });
}

function startBackgroundUpdates() {
    setInterval(() => {
        const onlineUsers = document.getElementById('usuarios-online');
        if (onlineUsers) {
            const currentCount = parseInt(onlineUsers.textContent) || 25;
            const change = Math.random() > 0.5 ? 1 : -1;
            const newCount = Math.max(20, currentCount + change);
            onlineUsers.textContent = newCount;
        }
    }, CONFIG.ONLINE_USERS_UPDATE_INTERVAL);
}

// ===== GUARDAR POSTS =====
function savePost(postId) {
    if (!STATE.currentUser) return;

    const post = STATE.posts.find(p => p.id === postId);
    if (!post) return;

    let savedPosts = JSON.parse(localStorage.getItem('isaui_saved_posts') || '[]');

    if (!savedPosts.find(p => p.id === postId)) {
        savedPosts.push({
            id: postId,
            titulo: post.titulo,
            autor: post.autor,
            fechaGuardado: new Date().toISOString()
        });

        localStorage.setItem('isaui_saved_posts', JSON.stringify(savedPosts));
        showMessage('Post guardado para leer después', 'success');
    } else {
        showMessage('Este post ya está guardado', 'info');
    }
}

// ===== MANEJO DE ERRORES GLOBALES =====
window.addEventListener('error', (event) => {
    console.error('Error global:', event.error);
    showMessage('Ha ocurrido un error inesperado', 'error');
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Promise rechazada:', event.reason);
    showMessage('Error en la aplicación', 'error');
});