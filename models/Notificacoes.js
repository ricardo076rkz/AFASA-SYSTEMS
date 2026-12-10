import { Notificacao, Perfil, Post, Curso, Aula, Comentario, resultado } from './entidades.js';
import { criterioPublico } from './Publicacao.js';
export async function criar(dados,transaction){
    const p=await Perfil.findByPk(dados.id_perfil,{attributes:['notificacoes_ativas'],transaction,lock:transaction.LOCK.SHARE});
    if(p&&p.notificacoes_ativas!==false)await Notificacao.create({...dados,tipo_destino:dados.id_comentario?'comentario':dados.id_aula?'aula':dados.id_curso?'curso':dados.id_post?'post':null},{transaction});
}
export async function listar(perfil) { return resultado(await Notificacao.findAll({ where: { id_perfil: perfil }, attributes: ['id_notificacao','mensagem','id_post','id_curso','id_aula','id_comentario','lida','criada_em'], order: [['criada_em', 'DESC'], ['id_notificacao', 'DESC']] })); }
export async function marcar(perfil, id) { const [, rows] = await Notificacao.update({ lida: true }, { where: { id_perfil: perfil, id_notificacao: id }, returning: ['id_notificacao'] }); return resultado(rows); }
export async function marcarTodas(perfil) { const [rowCount] = await Notificacao.update({ lida: true }, { where: { id_perfil: perfil, lida: false } }); return { rows: [], rowCount }; }
export async function destino(perfil,id){
    const n=await Notificacao.findOne({where:{id_perfil:perfil,id_notificacao:id}});if(!n)return null;
    if((n.tipo_destino==='aula'&&!n.id_aula)||(n.tipo_destino==='comentario'&&!n.id_comentario))return {indisponivel:true};
    if(n.id_post&&await Post.findByPk(n.id_post)){
        if(n.id_comentario&&!await Comentario.findOne({where:{id_comentario:n.id_comentario,id_post:n.id_post}}))return {indisponivel:true};
        return {url:'/consumidor/community.html?post='+n.id_post+(n.id_comentario?'&comentario='+n.id_comentario:'')};
    }
    if(n.id_curso&&await Curso.findOne({where:{id_curso:n.id_curso,...criterioPublico()}})){
        if(n.id_aula){
            if(!await Aula.findOne({where:{id_aula:n.id_aula,id_curso:n.id_curso,...criterioPublico()}}))return {indisponivel:true};
            return {url:'/consumidor/consumidor_conteudo.html?id='+n.id_curso+'&aula='+n.id_aula};
        }
        return {url:'/consumidor/course.html?id='+n.id_curso};
    }
    return {indisponivel:true};
}
