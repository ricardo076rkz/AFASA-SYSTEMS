import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const opcoes = tableName => ({ tableName, timestamps: false, freezeTableName: true });
const inteiro = (primaryKey = false) => ({ type: DataTypes.INTEGER, primaryKey, autoIncrement: primaryKey });
const texto = tamanho => ({ type: tamanho ? DataTypes.STRING(tamanho) : DataTypes.TEXT });

export const Usuario = sequelize.define('Usuario', {
    id_usuario: inteiro(true), cpf: { ...texto(11), allowNull: false }, nome: { ...texto(100), allowNull: false },
    email: { ...texto(150), allowNull: false }, senha: { ...texto(255), allowNull: false }
}, opcoes('usuario'));
export const Perfil = sequelize.define('Perfil', {
    id_perfil: inteiro(true), id_usuario: { type: DataTypes.INTEGER, allowNull: false }, xp: { type: DataTypes.INTEGER, defaultValue: 0 },
    foto_perfil: DataTypes.BLOB, foto_tipo: texto(20), tema: texto(6), notificacoes_ativas: { type: DataTypes.BOOLEAN, defaultValue: true }
}, opcoes('perfil'));
export const Consumidor = sequelize.define('Consumidor', { id_consumidor: inteiro(true), id_perfil: { type: DataTypes.INTEGER, allowNull: false }, pago: { type: DataTypes.BOOLEAN, defaultValue: false } }, opcoes('consumidor'));
export const Profissional = sequelize.define('Profissional', { id_perfil: { type: DataTypes.INTEGER, primaryKey: true }, descricao: DataTypes.TEXT }, opcoes('profissional'));
export const Curador = sequelize.define('Curador', { id_perfil: { type: DataTypes.INTEGER, primaryKey: true } }, opcoes('curador'));
export const Categoria = sequelize.define('Categoria', { id_categoria: inteiro(true), nome: { ...texto(100), allowNull: false } }, opcoes('categoria_curso'));
export const Curso = sequelize.define('Curso', { id_curso: inteiro(true), nome: { ...texto(150), allowNull: false }, descricao: DataTypes.TEXT, tempo: DataTypes.STRING, id_categoria: { type: DataTypes.INTEGER, allowNull: false }, id_perfil: DataTypes.INTEGER, status_publicacao: { ...texto(20), defaultValue: 'Pendente' } }, opcoes('curso'));
export const Aula = sequelize.define('Aula', { id_aula: inteiro(true), nome: { ...texto(150), allowNull: false }, duracao: { type: DataTypes.STRING, allowNull: false }, id_curso: { type: DataTypes.INTEGER, allowNull: false }, descricao: DataTypes.TEXT, marco_visualizacoes_10: { type: DataTypes.BOOLEAN, defaultValue: false }, status_publicacao: { ...texto(20), defaultValue: 'Pendente' } }, opcoes('aula'));
export const Planta = sequelize.define('Planta', { id_planta: inteiro(true), nome: { ...texto(100), allowNull: false }, descricao: DataTypes.TEXT, categoria: texto(50) }, opcoes('planta'));
export const Plantio = sequelize.define('Plantio', { id_data: inteiro(true), data: { type: DataTypes.DATEONLY, allowNull: false }, id_planta: { type: DataTypes.INTEGER, allowNull: false }, id_usuario: { type: DataTypes.INTEGER, allowNull: false } }, opcoes('data_plantio'));
export const Post = sequelize.define('Post', { id_post: inteiro(true), titulo: texto(30), conteudo: { type: DataTypes.TEXT, allowNull: false }, data: { type: DataTypes.DATEONLY }, informacao: DataTypes.TEXT, categoria: texto(100), id_perfil: { type: DataTypes.INTEGER, allowNull: false }, status_publicacao: { ...texto(20), defaultValue: 'Publicado' } }, opcoes('post'));
export const Sessao = sequelize.define('Sessao', { jti: { type: DataTypes.UUID, primaryKey: true }, id_usuario: { type: DataTypes.INTEGER, allowNull: false }, criado_em: { type: DataTypes.DATE }, expira_em: { type: DataTypes.DATE, allowNull: false }, revogado: { type: DataTypes.BOOLEAN, defaultValue: false } }, opcoes('sessao'));
export const Material = sequelize.define('Material', { id_material: inteiro(true), titulo: { ...texto(100), allowNull: false }, tipo: { ...texto(10), allowNull: false }, url: texto(500), id_curso: { type: DataTypes.INTEGER, allowNull: false }, id_aula: DataTypes.INTEGER, arquivo: DataTypes.BLOB, arquivo_nome: texto(255), arquivo_tipo: texto(100), descricao: DataTypes.TEXT }, opcoes('material'));
export const CursoFavorito = sequelize.define('CursoFavorito', { id_perfil: { type: DataTypes.INTEGER, primaryKey: true }, id_curso: { type: DataTypes.INTEGER, primaryKey: true } }, opcoes('curso_favorito'));
export const AulaFavorita = sequelize.define('AulaFavorita', { id_perfil: { type: DataTypes.INTEGER, primaryKey: true }, id_aula: { type: DataTypes.INTEGER, primaryKey: true } }, opcoes('aula_favorita'));
export const ConsumidorCurso = sequelize.define('ConsumidorCurso', { id_consumidor: { type: DataTypes.INTEGER, primaryKey: true }, id_curso: { type: DataTypes.INTEGER, primaryKey: true } }, opcoes('consumidor_curso'));
export const AulaConcluida = sequelize.define('AulaConcluida', { id_consumidor: { type: DataTypes.INTEGER, primaryKey: true }, id_curso: { type: DataTypes.INTEGER, allowNull: false }, id_aula: { type: DataTypes.INTEGER, primaryKey: true }, concluida_em: { type: DataTypes.DATE } }, opcoes('aula_concluida'));
export const PostCurtida = sequelize.define('PostCurtida', { id_post: { type: DataTypes.INTEGER, primaryKey: true }, id_perfil: { type: DataTypes.INTEGER, primaryKey: true } }, opcoes('post_curtida'));
export const Comentario = sequelize.define('Comentario', { id_comentario: inteiro(true), id_post: { type: DataTypes.INTEGER, allowNull: false }, id_perfil: { type: DataTypes.INTEGER, allowNull: false }, conteudo: { type: DataTypes.TEXT, allowNull: false }, criado_em: { type: DataTypes.DATE } }, opcoes('post_comentario'));
export const Notificacao = sequelize.define('Notificacao', { id_notificacao: inteiro(true), id_perfil: { type: DataTypes.INTEGER, allowNull: false }, mensagem: { type: DataTypes.TEXT, allowNull: false }, id_post: DataTypes.INTEGER, id_curso: DataTypes.INTEGER, id_aula: DataTypes.INTEGER, id_comentario: DataTypes.INTEGER, tipo_destino: texto(12), lida: { type: DataTypes.BOOLEAN, defaultValue: false }, criada_em: { type: DataTypes.DATE } }, opcoes('notificacao'));
export const AvaliacaoPost = sequelize.define('AvaliacaoPost', { id_avalia: inteiro(true), data: { type: DataTypes.DATEONLY }, motivo: DataTypes.TEXT, status: { ...texto(20), allowNull: false }, pendencia: texto(255), id_post: { type: DataTypes.INTEGER, allowNull: false }, id_curador: DataTypes.INTEGER }, opcoes('avalia'));
export const AvaliacaoCurso = sequelize.define('AvaliacaoCurso', { id_avaliacao: inteiro(true), id_perfil: { type: DataTypes.INTEGER, allowNull: false }, id_curso: { type: DataTypes.INTEGER, allowNull: false }, data: { type: DataTypes.DATEONLY }, motivo: DataTypes.TEXT, status: { ...texto(20), allowNull: false }, escopo: { ...texto(10), defaultValue: 'curso' } }, opcoes('avaliacao_curso'));
export const CuradorCurso = sequelize.define('CuradorCurso', { id_perfil: { type: DataTypes.INTEGER, primaryKey: true }, id_curso: { type: DataTypes.INTEGER, primaryKey: true } }, opcoes('curador_curso'));
export const CursoVisualizacao = sequelize.define('CursoVisualizacao', { id_visualizacao: inteiro(true), id_curso: { type: DataTypes.INTEGER, allowNull: false }, id_perfil: DataTypes.INTEGER, visualizada_em: { type: DataTypes.DATE } }, opcoes('curso_visualizacao'));
export const SenhaRecuperacao = sequelize.define('SenhaRecuperacao', { token_hash: { type: DataTypes.CHAR(64), primaryKey: true }, id_usuario: { type: DataTypes.INTEGER, allowNull: false }, expira_em: { type: DataTypes.DATE, allowNull: false } }, opcoes('senha_recuperacao'));
export const PostPlanta = sequelize.define('PostPlanta', { id_post: { type: DataTypes.INTEGER, primaryKey: true }, id_planta: { type: DataTypes.INTEGER, primaryKey: true } }, opcoes('post_planta'));
export const CursoPlanta = sequelize.define('CursoPlanta', { id_curso: { type: DataTypes.INTEGER, primaryKey: true }, id_planta: { type: DataTypes.INTEGER, primaryKey: true } }, opcoes('curso_planta'));

Usuario.hasOne(Perfil, { foreignKey: 'id_usuario', as: 'perfil' }); Perfil.belongsTo(Usuario, { foreignKey: 'id_usuario', as: 'usuario' });
Perfil.hasOne(Consumidor, { foreignKey: 'id_perfil', as: 'consumidor' }); Perfil.hasOne(Profissional, { foreignKey: 'id_perfil', as: 'profissional' }); Perfil.hasOne(Curador, { foreignKey: 'id_perfil', as: 'curador' });
Curso.belongsTo(Categoria, { foreignKey: 'id_categoria', as: 'categoriaCurso' }); Curso.belongsTo(Perfil, { foreignKey: 'id_perfil', as: 'autorPerfil' }); Aula.belongsTo(Curso, { foreignKey: 'id_curso', as: 'curso' });
Post.belongsTo(Perfil, { foreignKey: 'id_perfil', as: 'autorPerfil' }); Material.belongsTo(Aula, { foreignKey: 'id_aula', as: 'aula' });

export function resultado(rows) { const lista = rows ? (Array.isArray(rows) ? rows : [rows]) : []; return { rows: lista.map(row => row?.get ? row.get({ plain: true }) : row), rowCount: lista.length }; }

export const PostFoto = sequelize.define('PostFoto', { id_foto: inteiro(true), id_post: { type: DataTypes.INTEGER, allowNull: false }, tipo: texto(20), arquivo: DataTypes.BLOB }, opcoes('post_foto'));
export const AulaVisualizacao = sequelize.define('AulaVisualizacao', { id_evento: { type: DataTypes.UUID, primaryKey: true }, id_aula: DataTypes.INTEGER, id_perfil: DataTypes.INTEGER, visualizada_em: DataTypes.DATE }, opcoes('aula_visualizacao'));
Post.hasMany(PostFoto, { foreignKey: 'id_post', as: 'fotos' });
