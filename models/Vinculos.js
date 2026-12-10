import { pendenteCurso } from './Publicacao.js';
import { leituraConsistente } from './leitura.js';
import { Op } from 'sequelize';
import sequelize from '../config/database.js';
import { Post, Curso, Planta, PostPlanta, CursoPlanta, resultado } from './entidades.js';
const tabelas={post:{entidade:Post,associativa:PostPlanta,id:'id_post'},curso:{entidade:Curso,associativa:CursoPlanta,id:'id_curso'}};
export async function listar(tipo,id) {
    return leituraConsistente(async transaction => {const t=tabelas[tipo];const vinculos=await t.associativa.findAll({transaction,where:{[t.id]:id},raw:true});return resultado(await Planta.findAll({transaction,where:{id_planta:{[Op.in]:vinculos.map(v=>v.id_planta)}},attributes:['id_planta','nome','descricao','categoria'],order:[['nome','ASC']]}));
    });
}
export async function existe(tipo,id) {const t=tabelas[tipo];return resultado(await t.entidade.findByPk(id,{attributes:[t.id]})?{'?column?':1}:null);}
export async function adicionar(tipo,id,id_perfil,id_planta) {const t=tabelas[tipo];return sequelize.transaction(async transaction=>{const entidade=await t.entidade.findOne({where:{[t.id]:id,id_perfil},transaction,lock:transaction.LOCK.UPDATE});if(!entidade)return resultado(null);const [,criado]=await t.associativa.findOrCreate({where:{[t.id]:id,id_planta},transaction});if(criado){if(tipo==='curso')await pendenteCurso(id,transaction);else await entidade.update({status_publicacao:'Publicado'},{transaction});}return resultado({id_planta:Number(id_planta)});});}
export async function remover(tipo,id,id_perfil,id_planta) {const t=tabelas[tipo];return sequelize.transaction(async transaction=>{const entidade=await t.entidade.findOne({where:{[t.id]:id,id_perfil},transaction,lock:transaction.LOCK.UPDATE});if(!entidade)return resultado(null);const removidos=await t.associativa.destroy({where:{[t.id]:id,id_planta},transaction});if(removidos){if(tipo==='curso')await pendenteCurso(id,transaction);else await entidade.update({status_publicacao:'Publicado'},{transaction});}return resultado(removidos?{id_planta:Number(id_planta)}:null);});}
