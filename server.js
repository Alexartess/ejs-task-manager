const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const bodyParser = require('body-parser');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Настройка Multer для загрузки файлов
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'public/uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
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
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Функции для работы с задачами
const tasksFile = path.join(__dirname, 'data', 'tasks.json');

function readTasks() {
  try {
    if (!fs.existsSync(path.dirname(tasksFile))) {
      fs.mkdirSync(path.dirname(tasksFile), { recursive: true });
    }
    
    if (!fs.existsSync(tasksFile)) {
      fs.writeFileSync(tasksFile, JSON.stringify([]));
      return [];
    }
    
    const data = fs.readFileSync(tasksFile, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading tasks:', error);
    return [];
  }
}

function writeTasks(tasks) {
  try {
    fs.writeFileSync(tasksFile, JSON.stringify(tasks, null, 2));
  } catch (error) {
    console.error('Error writing tasks:', error);
  }
}

// Маршруты
app.get('/', (req, res) => {
  const tasks = readTasks();
  const filter = req.query.filter || 'all';
  
  let filteredTasks = tasks;
  if (filter === 'completed') {
    filteredTasks = tasks.filter(task => task.completed);
  } else if (filter === 'active') {
    filteredTasks = tasks.filter(task => !task.completed);
  }
  
  res.render('index', { 
    tasks: filteredTasks, 
    currentFilter: filter 
  });
});

app.get('/task/new', (req, res) => {
  res.render('task-form', { task: null });
});

app.get('/task/edit/:id', (req, res) => {
  const tasks = readTasks();
  const task = tasks.find(t => t.id === req.params.id);
  
  if (!task) {
    return res.redirect('/');
  }
  
  res.render('task-form', { task });
});

app.post('/task', upload.single('attachment'), (req, res) => {
  const tasks = readTasks();
  const newTask = {
    id: uuidv4(),
    title: req.body.title,
    description: req.body.description || '',
    dueDate: req.body.dueDate || null,
    completed: false,
    createdAt: new Date().toISOString(),
    attachment: req.file ? `/uploads/${req.file.filename}` : null
  };
  
  tasks.push(newTask);
  writeTasks(tasks);
  res.redirect('/');
});

app.post('/task/update/:id', upload.single('attachment'), (req, res) => {
  const tasks = readTasks();
  const taskIndex = tasks.findIndex(t => t.id === req.params.id);
  
  if (taskIndex === -1) {
    return res.redirect('/');
  }
  
  tasks[taskIndex] = {
    ...tasks[taskIndex],
    title: req.body.title,
    description: req.body.description || '',
    dueDate: req.body.dueDate || null,
    completed: req.body.completed === 'on',
    attachment: req.file ? `/uploads/${req.file.filename}` : tasks[taskIndex].attachment
  };
  
  writeTasks(tasks);
  res.redirect('/');
});

app.post('/task/toggle/:id', (req, res) => {
  const tasks = readTasks();
  const taskIndex = tasks.findIndex(t => t.id === req.params.id);
  
  if (taskIndex !== -1) {
    tasks[taskIndex].completed = !tasks[taskIndex].completed;
    writeTasks(tasks);
  }
  
  res.redirect('/');
});

app.post('/task/delete/:id', (req, res) => {
  const tasks = readTasks();
  const filteredTasks = tasks.filter(t => t.id !== req.params.id);
  writeTasks(filteredTasks);
  res.redirect('/');
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});