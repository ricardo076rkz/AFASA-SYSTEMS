import { Material, Curso, Aula, resultado } from './entidades.js';
import sequelize from '../config/database.js';
import { pendenteCurso, registroVisivel, aulaVisivel, estadosPublicos, revisarAulaNaoPublicada } from './Publicacao.js';
import { leituraConsistente } from './leitura.js';
export async function buscarDonoCurso([id_curso]) {return resultado(await Curso.findByPk(id_curso,{attributes:['id_perfil']}));}
export async function verificarAula([id_aula,id_curso]) {return resultado(await Aula.findOne({where:{id_aula,id_curso},attributes:['id_aula']})?{'?column?':1}:null);}
async function permitido(m,usuario,transaction) {return m&&await registroVisivel('curso',m.id_curso,usuario,transaction)&&(!m.id_aula||await aulaVisivel(m.id_aula,usuario,transaction));}
export async function buscarArquivo([id_material], usuario) {return leituraConsistente(async transaction=>{const m=await Material.findByPk(id_material,{transaction,attributes:['id_curso','id_aula','arquivo','arquivo_nome','arquivo_tipo']});return resultado(await permitido(m,usuario,transaction)?m:null);});}
const incluir=[{model:Aula,as:'aula',attributes:['nome','status_publicacao']}];
function plano(m,comCurso=false,revisao=false) {const r={id_material:m.id_material,titulo:m.titulo,descricao:m.descricao,tipo:m.tipo,url:m.url,id_aula:m.id_aula,aula_nome:m.aula?.nome??null,arquivo_url:m.arquivo!==null?'/api/'+(revisao?'revisao/':'')+'materiais/'+m.id_material+'/arquivo':null};if(comCurso)r.id_curso=m.id_curso;return r;}
export async function listarPorCurso([id_curso], usuario) {return leituraConsistente(async transaction=>{if(!await registroVisivel('curso',id_curso,usuario,transaction))return {...resultado([]),negado:true};const rows=await Material.findAll({transaction,where:{id_curso},include:incluir,order:[['id_aula','ASC NULLS FIRST'],['id_material','ASC']]});return resultado(rows.filter(m=>usuario?.revisaoConteudo||!m.id_aula||estadosPublicos.includes(m.aula?.status_publicacao)).map(m=>plano(m,false,usuario?.revisaoConteudo)));});}
export async function criar([titulo,tipo,url,id_curso,id_aula,arquivo,arquivo_nome,arquivo_tipo,descricao]) {
    return sequelize.transaction(async transaction => {
        await Curso.findByPk(id_curso, { transaction, lock: transaction.LOCK.UPDATE });
        const m=await Material.create({titulo,tipo,url,id_curso,id_aula,arquivo,arquivo_nome,arquivo_tipo,descricao},{transaction});
        await revisarAulaNaoPublicada(id_aula,transaction);
        await pendenteCurso(id_curso, transaction);
        return resultado({id_material:m.id_material});
    });
}
export async function buscarCompleto([id_material]) {return resultado(await Material.findByPk(id_material));}
async function alterar(id_material, dados, excluir=false) {
    return sequelize.transaction(async transaction => {
        const referencia = await Material.findByPk(id_material, { attributes: ['id_curso'], transaction });
        if (!referencia) return { rows: [], rowCount: 0 };
        await Curso.findByPk(referencia.id_curso, { transaction, lock: transaction.LOCK.UPDATE });
        const material = await Material.findByPk(id_material, { transaction, lock: transaction.LOCK.UPDATE });
        if (!material) return { rows: [], rowCount: 0 };
        if (excluir) await material.destroy({ transaction });
        else await material.update(dados, { transaction });
        await revisarAulaNaoPublicada(material.id_aula,transaction);
        await pendenteCurso(referencia.id_curso, transaction);
        return { rows: [], rowCount: 1 };
    });
}
export async function atualizarArquivo([titulo,tipo,id_aula,arquivo,arquivo_nome,arquivo_tipo,id_material,descricao]) {return alterar(id_material,{titulo,tipo,url:null,id_aula,arquivo,arquivo_nome,arquivo_tipo,descricao});}
export async function atualizarUrl([titulo,tipo,url,id_aula,id_material,descricao]) {return alterar(id_material,{titulo,tipo,url,id_aula,arquivo:null,arquivo_nome:null,arquivo_tipo:null,descricao});}
export async function atualizarMetadados([titulo,tipo,id_aula,id_material,descricao]) {return alterar(id_material,{titulo,tipo,id_aula,descricao});}
export async function buscarCurso([id_material]) {return resultado(await Material.findByPk(id_material,{attributes:['id_curso']}));}
export async function excluir([id_material]) {return alterar(id_material,null,true);}
export async function consultar(id, usuario) {return leituraConsistente(async transaction=>{const m=await Material.findByPk(id,{transaction,include:incluir});return resultado(await permitido(m,usuario,transaction)?plano(m,true,usuario?.revisaoConteudo):null);});}
