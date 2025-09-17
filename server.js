const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Multer для загрузки файлов
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = 'uploads/';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir);
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }
});

// База данных (JSON файл)
const DB_FILE = 'data.json';

function readTasks() {
    try {
        if (fs.existsSync(DB_FILE)) {
            const data = fs.readFileSync(DB_FILE, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error reading tasks:', error);
    }
    return [];
}

function saveTasks(tasks) {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(tasks, null, 2));
    } catch (error) {
        console.error('Error saving tasks:', error);
    }
}

// Функции для генерации HTML
function escapeHTML(text) {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function generateTaskList(tasks, currentFilter = 'all', searchQuery = '') {
    if (tasks.length === 0) {
        return '<p class="no-tasks">No tasks found</p>';
    }

    return tasks.map(task => `
        <div class="task-item">
            <div class="task-header">
                <h3 class="task-title">${escapeHTML(task.title)}</h3>
                <span class="task-status status-${task.status}">
                    ${task.status.toUpperCase()}
                </span>
            </div>
            
            ${task.description ? `<p class="task-description">${escapeHTML(task.description)}</p>` : ''}
            
            ${task.dueDate ? `
                <div class="task-due-date">
                    <strong>Due:</strong> ${new Date(task.dueDate).toLocaleDateString()}
                </div>
            ` : ''}
            
            ${task.attachment ? `
                <div class="task-attachment">
                    <strong>Attachment:</strong>
                    <a href="/download/${task.attachment.filename}" download="${escapeHTML(task.attachment.originalName)}">
                        ${escapeHTML(task.attachment.originalName)}
                    </a>
                </div>
            ` : ''}
            
            <div class="task-actions">
                <form method="POST" action="/update-status/${task.id}" class="status-form">
                    <select name="status" onchange="this.form.submit()">
                        <option value="new" ${task.status === 'new' ? 'selected' : ''}>New</option>
                        <option value="in-progress" ${task.status === 'in-progress' ? 'selected' : ''}>In Progress</option>
                        <option value="completed" ${task.status === 'completed' ? 'selected' : ''}>Completed</option>
                    </select>
                </form>
                
                <form method="POST" action="/delete-task/${task.id}" class="delete-form">
                    <button type="submit" onclick="return confirm('Delete this task?')">Delete</button>
                </form>
            </div>
        </div>
    `).join('');
}

function generateHTML(tasks, currentFilter = 'all', searchQuery = '') {
    const filteredTasks = filterTasks(tasks, currentFilter, searchQuery);
    
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Task Manager</title>
    <link rel="stylesheet" href="/style.css">
</head>
<body>
    <div class="container">
        <header>
            <h1>📝 Task Manager</h1>
        </header>

        <section class="filters">
            <form method="GET" action="/" class="filter-form">
                <select name="status" onchange="this.form.submit()">
                    <option value="all" ${currentFilter === 'all' ? 'selected' : ''}>All Tasks</option>
                    <option value="new" ${currentFilter === 'new' ? 'selected' : ''}>New</option>
                    <option value="in-progress" ${currentFilter === 'in-progress' ? 'selected' : ''}>In Progress</option>
                    <option value="completed" ${currentFilter === 'completed' ? 'selected' : ''}>Completed</option>
                </select>
            </form>

            <form method="GET" action="/" class="search-form">
                <input type="hidden" name="status" value="${currentFilter}">
                <input type="text" name="search" placeholder="Search tasks..." value="${escapeHTML(searchQuery)}">
                <button type="submit">Search</button>
            </form>
        </section>

        <main>
            <section class="tasks-section">
                <h2>Tasks (${filteredTasks.length})</h2>
                <div class="tasks-list">
                    ${generateTaskList(filteredTasks, currentFilter, searchQuery)}
                </div>
            </section>

            <section class="add-task-section">
                <h2>Add New Task</h2>
                <form method="POST" action="/add-task" enctype="multipart/form-data" class="task-form">
                    <div class="form-group">
                        <label for="title">Title *</label>
                        <input type="text" id="title" name="title" required>
                    </div>

                    <div class="form-group">
                        <label for="description">Description</label>
                        <textarea id="description" name="description" rows="3"></textarea>
                    </div>

                    <div class="form-group">
                        <label for="status">Status</label>
                        <select id="status" name="status">
                            <option value="new">New</option>
                            <option value="in-progress">In Progress</option>
                            <option value="completed">Completed</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label for="dueDate">Due Date</label>
                        <input type="date" id="dueDate" name="dueDate">
                    </div>

                    <div class="form-group">
                        <label for="attachment">Attachment</label>
                        <input type="file" id="attachment" name="attachment">
                        <small>Max 5MB (images, documents, text files)</small>
                    </div>

                    <button type="submit" class="btn-primary">Add Task</button>
                </form>
            </section>
        </main>
    </div>

    <script>
        function confirm(message) {
            return window.confirm(message);
        }
    </script>
</body>
</html>`;
}

function filterTasks(tasks, statusFilter, searchQuery) {
    let filtered = tasks;

    // Фильтр по статусу
    if (statusFilter && statusFilter !== 'all') {
        filtered = filtered.filter(task => task.status === statusFilter);
    }

    // Поиск
    if (searchQuery) {
        const query = searchQuery.toLowerCase();
        filtered = filtered.filter(task => 
            task.title.toLowerCase().includes(query) ||
            (task.description && task.description.toLowerCase().includes(query))
        );
    }

    return filtered;
}

// Маршруты
app.get('/', (req, res) => {
    const tasks = readTasks();
    const statusFilter = req.query.status || 'all';
    const searchQuery = req.query.search || '';
    
    const html = generateHTML(tasks, statusFilter, searchQuery);
    res.send(html);
});

app.post('/add-task', upload.single('attachment'), (req, res) => {
    const { title, description, status, dueDate } = req.body;
    
    const newTask = {
        id: uuidv4(),
        title: escapeHTML(title || 'Untitled Task'),
        description: escapeHTML(description || ''),
        status: status || 'new',
        dueDate: dueDate || null,
        createdAt: new Date().toISOString(),
        attachment: req.file ? {
            filename: req.file.filename,
            originalName: req.file.originalname
        } : null
    };

    const tasks = readTasks();
    tasks.push(newTask);
    saveTasks(tasks);

    res.redirect('/');
});

app.post('/update-status/:id', (req, res) => {
    const taskId = req.params.id;
    const { status } = req.body;

    const tasks = readTasks();
    const task = tasks.find(t => t.id === taskId);

    if (task) {
        task.status = status;
        saveTasks(tasks);
    }

    res.redirect('/');
});

app.post('/delete-task/:id', (req, res) => {
    const taskId = req.params.id;

    const tasks = readTasks();
    const taskIndex = tasks.findIndex(t => t.id === taskId);

    if (taskIndex !== -1) {
        const task = tasks[taskIndex];
        // Удаляем прикрепленный файл если есть
        if (task.attachment) {
            const filePath = path.join(__dirname, 'uploads', task.attachment.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
        tasks.splice(taskIndex, 1);
        saveTasks(tasks);
    }

    res.redirect('/');
});

app.get('/download/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, 'uploads', filename);

    if (fs.existsSync(filePath)) {
        res.download(filePath);
    } else {
        res.status(404).send('File not found');
    }
});

// Создаем необходимые директории
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

if (!fs.existsSync('public')) {
    fs.mkdirSync('public');
}

// Инициализируем базу данных если её нет
if (!fs.existsSync(DB_FILE)) {
    saveTasks([]);
}

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});