import { acessoPagina, somenteAutorCurso } from '../middlewares/verificarToken.js';
import express from 'express';
const router = express.Router();
import * as Paginas from '../controllers/PaginasController.js';

router.get('/', Paginas.renderizar('index'));
router.get('/consumidor/about.html', Paginas.renderizar('consumidor/about'));
router.get('/consumidor/about', Paginas.renderizar('consumidor/about'));
router.get('/consumidor/calculator.html', Paginas.renderizar('consumidor/calculator'));
router.get('/consumidor/calculator', Paginas.renderizar('consumidor/calculator'));
router.get('/consumidor/community.html', Paginas.renderizar('consumidor/community'));
router.get('/consumidor/community', Paginas.renderizar('consumidor/community'));
router.get('/consumidor/consumidor_conteudo.html', acessoPagina(), Paginas.renderizar('consumidor/consumidor_conteudo'));
router.get('/consumidor/consumidor_conteudo', acessoPagina(), Paginas.renderizar('consumidor/consumidor_conteudo'));
router.get('/consumidor/consumidor_curso.html', acessoPagina(), Paginas.renderizar('consumidor/consumidor_curso'));
router.get('/consumidor/consumidor_curso', acessoPagina(), Paginas.renderizar('consumidor/consumidor_curso'));
router.get('/consumidor/course.html', Paginas.renderizar('consumidor/course'));
router.get('/consumidor/course', Paginas.renderizar('consumidor/course'));
router.get('/consumidor/create-post.html', acessoPagina(), Paginas.renderizar('consumidor/create-post'));
router.get('/consumidor/create-post', acessoPagina(), Paginas.renderizar('consumidor/create-post'));
router.get('/consumidor/home.html', Paginas.renderizar('consumidor/home'));
router.get('/consumidor/home', Paginas.renderizar('consumidor/home'));
router.get('/consumidor/mission.html', Paginas.renderizar('consumidor/mission'));
router.get('/consumidor/mission', Paginas.renderizar('consumidor/mission'));
router.get('/consumidor/plant-guide.html', Paginas.renderizar('consumidor/plant-guide'));
router.get('/consumidor/plant-guide', Paginas.renderizar('consumidor/plant-guide'));
router.get('/consumidor/profile.html', acessoPagina(), Paginas.renderizar('consumidor/profile'));
router.get('/consumidor/profile', acessoPagina(), Paginas.renderizar('consumidor/profile'));
router.get('/curador/curador-dashboard.html', acessoPagina('curator'), Paginas.renderizar('curador/curador-dashboard'));
router.get('/curador/curador-dashboard', acessoPagina('curator'), Paginas.renderizar('curador/curador-dashboard'));

router.get('/index.html', Paginas.renderizar('index'));
router.get('/index', Paginas.renderizar('index'));
router.get('/login.html', Paginas.renderizar('login'));
router.get('/login', Paginas.renderizar('login'));

router.get('/profissional/criar-curso.html', acessoPagina('professional'), Paginas.renderizar('profissional/criar-curso'));
router.get('/profissional/criar-curso', acessoPagina('professional'), Paginas.renderizar('profissional/criar-curso'));
router.get('/profissional/criar-receita.html', acessoPagina('professional'), Paginas.renderizar('profissional/criar-receita'));
router.get('/profissional/criar-receita', acessoPagina('professional'), Paginas.renderizar('profissional/criar-receita'));
router.get('/profissional/materiais-curso.html', acessoPagina('professional'), somenteAutorCurso, Paginas.renderizar('profissional/materiais-curso'));
router.get('/profissional/materiais-curso', acessoPagina('professional'), somenteAutorCurso, Paginas.renderizar('profissional/materiais-curso'));
router.get('/profissional/profissional-dashboard.html', acessoPagina('professional'), Paginas.renderizar('profissional/profissional-dashboard'));
router.get('/profissional/profissional-dashboard', acessoPagina('professional'), Paginas.renderizar('profissional/profissional-dashboard'));
router.get('/signup.html', Paginas.renderizar('signup'));
router.get('/signup', Paginas.renderizar('signup'));

export default router;
