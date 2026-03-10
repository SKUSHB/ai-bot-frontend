// ===== ИНИЦИАЛИЗАЦИЯ TELEGRAM =====
const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

// Применяем цвета Telegram
if (tg.colorScheme === 'light') {
    document.body.classList.add('light-theme');
}

// ===== СОСТОЯНИЕ =====
const state = {
    currentModel: 'gpt-4o',
    messages: [],          // история чата
    isLoading: false,
    userId: tg.initDataUnsafe?.user?.id || 'anonymous'
};

// ===== КОНФИГ =====
const CONFIG = {
    API_URL: 'https://ai-ai-bot-production.up.railway.app/api/chat', // ← сюда вставишь свой URL
    MODELS: {
        'gpt-4o': {
            name: 'GPT-4o',
            badge: 'gpt',
            icon: '🧠',
            color: '#10a37f'
        },
        'claude-3-5-sonnet': {
            name: 'Claude 3.5',
            badge: 'claude',
            icon: '⚡️',
            color: '#cc785c'
        }
    }
};

// ===== ПЕРЕКЛЮЧЕНИЕ МОДЕЛЕЙ =====
function selectModel(model) {
    state.currentModel = model;
    
    // Обновляем кнопки
    document.querySelectorAll('.model-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.model === model);
    });
    
    // Обновляем индикатор
    const modelInfo = CONFIG.MODELS[model];
    const dot = document.querySelector('.active-dot');
    const nameEl = document.getElementById('active-model-name');
    
    dot.style.background = modelInfo.color;
    nameEl.textContent = ${modelInfo.name} активен;
    
    // Вибрация в Telegram
    tg.HapticFeedback.selectionChanged();
    
    // Уведомление в чат
    addSystemMessage(Переключено на ${modelInfo.icon} ${modelInfo.name});
}

// Вешаем на кнопки
document.querySelectorAll('.model-btn').forEach(btn => {
    btn.addEventListener('click', () => selectModel(btn.dataset.model));
});

// ===== ОТПРАВКА СООБЩЕНИЯ =====
async function sendMessage() {
    const input = document.getElementById('user-input');
    const text = input.value.trim();
    
    if (!text || state.isLoading) return;
    
    // Очищаем поле
    input.value = '';
    updateCharCount();
    autoResize(input);
    
    // Убираем приветствие
    const welcome = document.querySelector('.welcome-message');
    if (welcome) welcome.remove();
    
    // Добавляем сообщение пользователя
    addMessage('user', text);
    
    // Добавляем в историю
    state.messages.push({ role: 'user', content: text });
    
    // Показываем загрузку
    const typingId = showTyping();
    state.isLoading = true;
    updateSendBtn();
    
    try {
        const response = await fetchAI(text);
        
        // Убираем загрузку
        removeTyping(typingId);
        
        // Добавляем ответ
        addMessage('assistant', response, state.currentModel);
        state.messages.push({ role: 'assistant', content: response });
        
    } catch (error) {
        removeTyping(typingId);
        addMessage('assistant', ❌ Ошибка: ${error.message}, state.currentModel);
        tg.HapticFeedback.notificationOccurred('error');
    } finally {
        state.isLoading = false;
        updateSendBtn();
    }
}

// ===== ЗАПРОС К API =====
async function fetchAI(text) {
    const response = await fetch(CONFIG.API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Telegram-User-Id': state.userId
        },
        body: JSON.stringify({
            model: state.currentModel,
            messages: state.messages,
            userId: state.userId
        })
    });
    
    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Сервер недоступен');
    }
    
    const data = await response.json();
    return data.content;
}

// ===== ДОБАВЛЕНИЕ СООБЩЕНИЙ В ЧАТ =====
function addMessage(role, content, model = null) {
    const chat = document.getElementById('chat-container');
    const modelInfo = model ? CONFIG.MODELS[model] : null;
    
    const messageEl = document.createElement('div');
    messageEl.className = message ${role};
    
    const time = new Date().toLocaleTimeString('ru', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    messageEl.innerHTML = 
        <div class="message-bubble">${escapeHtml(content)}</div>
        <div class="message-meta">
            ${modelInfo ? <span class="model-badge ${modelInfo.badge}">${modelInfo.icon} ${modelInfo.name}</span> : ''}
            <span>${time}</span>
        </div>
    ;
    
    chat.appendChild(messageEl);
    scrollToBottom();
    
    // Вибрация при получении ответа
    if (role === 'assistant') {
        tg.HapticFeedback.notificationOccurred('success');
    }
}

function addSystemMessage(text) {
    const chat = document.getElementById('chat-container');
    const el = document.createElement('div');
    el.className = 'system-message';
    el.style.cssText = 
        text-align: center;
        font-size: 12px;
        color: var(--text-secondary);
        padding: 8px;
        animation: slideIn 0.3s ease;
    ;
    el.textContent = text;
    chat.appendChild(el);
    scrollToBottom();
    
    // Удаляем через 3 секунды
    setTimeout(() => el.remove(), 3000);
}

// ===== ИНДИКАТОР ЗАГРУЗКИ =====
function showTyping() {
    const chat = document.getElementById('chat-container');
    const modelInfo = CONFIG.MODELS[state.currentModel];
    const id = 'typing-' + Date.now();
    
    const el = document.createElement('div');
    el.id = id;
    el.innerHTML = 
        <div class="typing-indicator">
            <div class="typing-dots">
                <span></span><span></span><span></span>
            </div>
            <span class="typing-model">${modelInfo.icon} ${modelInfo.name} печатает...</span>
        </div>
    ;
    
    chat.appendChild(el);
    scrollToBottom();
    return id;
}

function removeTyping(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}

// ===== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ =====
function scrollToBottom() {
    const chat = document.getElementById('chat-container');
    chat.scrollTop = chat.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function updateSendBtn() {
    const btn = document.getElementById('send-btn');
    btn.disabled = state.isLoading;
}

function updateCharCount() {
    const input = document.getElementById('user-input');
    document.getElementById('char-count').textContent = input.value.length;
}

function autoResize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
}

// ===== СОБЫТИЯ ВВОДА =====
const input = document.getElementById('user-input');

input.addEventListener('input', () => {
    updateCharCount();
    autoResize(input);
});

input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

// ===== КНОПКА НАЗАД TELEGRAM =====
tg.BackButton.onClick(() => {
    if (state.messages.length > 0) {
        tg.showConfirm('Очистить чат и выйти?', (confirmed) => {
            if (confirmed) tg.close();
        });
    } else {
        tg.close();
    }
});

if (state.messages.length > 0) {
    tg.BackButton.show();
}
