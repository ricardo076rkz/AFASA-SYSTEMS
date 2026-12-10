import { leituraConsistente } from './leitura.js';
import { Op } from 'sequelize';
import { Curso, Aula, CursoFavorito, AulaFavorita, resultado } from './entidades.js';
import { criterioVisivel, criterioPublico } from './Publicacao.js';
const mapa={curso_favorito:{modelo:CursoFavorito, recurso:Curso, chave:'id_curso'},aula_favorita:{modelo:AulaFavorita,recurso:Aula,chave:'id_aula'}};
export async function listarCursos([id_perfil], usuario) {
    return leituraConsistente(async transaction => { const f=await CursoFavorito.findAll({transaction,where:{id_perfil},raw:true});return resultado(await Curso.findAll({transaction,where:{id_curso:{[Op.in]:f.map(x=>x.id_curso)},...criterioVisivel(usuario)},attributes:['id_curso','nome'],order:[['nome','ASC']]})); 
    });
}
export async function listarAulas([id_perfil], usuario) {
    return leituraConsistente(async transaction => { const f=await AulaFavorita.findAll({transaction,where:{id_perfil},raw:true}); const aulas=await Aula.findAll({transaction,where:{id_aula:{[Op.in]:f.map(x=>x.id_aula)},...criterioPublico()},attributes:['id_aula','id_curso','nome'],order:[['nome','ASC']],raw:true});const cursos=await Curso.findAll({transaction,where:{id_curso:{[Op.in]:aulas.map(x=>x.id_curso)},...criterioVisivel(usuario)},attributes:['id_curso','nome'],raw:true});const nomes=new Map(cursos.map(c=>[c.id_curso,c.nome]));return resultado(aulas.filter(a=>nomes.has(a.id_curso)).map(a=>({...a,curso_nome:nomes.get(a.id_curso)}))); 
    });
}
export async function verificarRecurso(config,[id]) { const m=mapa[config.tabela];return resultado(await m.recurso.findOne({where:{[m.chave]:id,...(m.recurso===Aula?criterioPublico():{})},attributes:[m.chave]})?{'?column?':1}:null); }
export async function adicionar(config,[id_perfil,id]) { const m=mapa[config.tabela];const [,criado]=await m.modelo.findOrCreate({where:{id_perfil,[m.chave]:id}});return {rows:[],rowCount:criado?1:0}; }
export async function remover(config,[id_perfil,id]) {const m=mapa[config.tabela];return {rows:[],rowCount:await m.modelo.destroy({where:{id_perfil,[m.chave]:id}})};}
