



CREATE TABLE IF NOT EXISTS usuario (
    id_usuario INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cpf VARCHAR(11) NOT NULL UNIQUE,
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    senha VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS perfil (
    id_perfil INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario INT NOT NULL UNIQUE,
    xp INT DEFAULT 0,
    CONSTRAINT fk_usuario_perfil
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS consumidor (
    id_consumidor INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_perfil INT NOT NULL UNIQUE,
    pago BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_perfil_consumidor
        FOREIGN KEY (id_perfil)
        REFERENCES perfil(id_perfil)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS profissional (
    id_perfil INT PRIMARY KEY,
    descricao TEXT,
    CONSTRAINT fk_perfil_prof
        FOREIGN KEY (id_perfil)
        REFERENCES perfil(id_perfil)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS curador (
    id_perfil INT PRIMARY KEY,
    CONSTRAINT fk_perfil_curador
        FOREIGN KEY (id_perfil)
        REFERENCES perfil(id_perfil)
        ON DELETE CASCADE
);


CREATE TABLE IF NOT EXISTS post (
    id_post INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conteudo TEXT NOT NULL,
    data DATE NOT NULL DEFAULT CURRENT_DATE,
    informacao TEXT,
    id_perfil INT NOT NULL,
    CONSTRAINT fk_perfil_post
        FOREIGN KEY (id_perfil)
        REFERENCES perfil(id_perfil)
        ON DELETE CASCADE
);


CREATE TABLE IF NOT EXISTS categoria_curso (
    id_categoria INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(100) NOT NULL
);


CREATE TABLE IF NOT EXISTS curso (
    id_curso INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    descricao TEXT,
    tempo INTERVAL,
    id_categoria INT NOT NULL,
    CONSTRAINT fk_cat_curso
        FOREIGN KEY (id_categoria)
        REFERENCES categoria_curso(id_categoria)
);

CREATE TABLE IF NOT EXISTS aula (
    id_aula INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    duracao INTERVAL NOT NULL,
    id_curso INT NOT NULL,
    CONSTRAINT fk_curso_aula
        FOREIGN KEY (id_curso)
        REFERENCES curso(id_curso)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS planta (
    id_planta INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    descricao TEXT,
    categoria VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS data_plantio (
    id_data INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    data DATE NOT NULL,
    id_planta INT NOT NULL,
    id_usuario INT NOT NULL,
    CONSTRAINT fk_planta_data
        FOREIGN KEY (id_planta)
        REFERENCES planta(id_planta)
        ON DELETE CASCADE,
    CONSTRAINT fk_user_data
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS saldo (
    id_saldo INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    data DATE NOT NULL,
    status VARCHAR(20),
    valor DECIMAL(10,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS avalia (
    id_avalia INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    data DATE NOT NULL DEFAULT CURRENT_DATE,
    motivo TEXT,
    status VARCHAR(20) NOT NULL,
    pendencia VARCHAR(255),
    id_post INT NOT NULL,
    CONSTRAINT fk_post_avalia
        FOREIGN KEY (id_post)
        REFERENCES post(id_post)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS consumidor_curso (
    id_consumidor INT NOT NULL,
    id_curso INT NOT NULL,

    CONSTRAINT pk_consumidor_curso
        PRIMARY KEY (id_consumidor, id_curso),

    CONSTRAINT fk_consumidor_curso_consumidor
        FOREIGN KEY (id_consumidor)
        REFERENCES consumidor(id_consumidor)
        ON DELETE CASCADE,

    CONSTRAINT fk_consumidor_curso_curso
        FOREIGN KEY (id_curso)
        REFERENCES curso(id_curso)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS post_planta (
    id_post INT NOT NULL,
    id_planta INT NOT NULL,

    CONSTRAINT pk_post_planta
        PRIMARY KEY (id_post, id_planta),

    CONSTRAINT fk_post_planta_post
        FOREIGN KEY (id_post)
        REFERENCES post(id_post)
        ON DELETE CASCADE,

    CONSTRAINT fk_post_planta_planta
        FOREIGN KEY (id_planta)
        REFERENCES planta(id_planta)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS curso_planta (
    id_curso INT NOT NULL,
    id_planta INT NOT NULL,

    CONSTRAINT pk_curso_planta
        PRIMARY KEY (id_curso, id_planta),

    CONSTRAINT fk_curso_planta_curso
        FOREIGN KEY (id_curso)
        REFERENCES curso(id_curso)
        ON DELETE CASCADE,

    CONSTRAINT fk_curso_planta_planta
        FOREIGN KEY (id_planta)
        REFERENCES planta(id_planta)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS curador_curso (
    id_perfil INT NOT NULL,
    id_curso INT NOT NULL,

    CONSTRAINT pk_curador_curso
        PRIMARY KEY (id_perfil, id_curso),

    CONSTRAINT fk_curador_curso_curador
        FOREIGN KEY (id_perfil)
        REFERENCES curador(id_perfil)
        ON DELETE CASCADE,

    CONSTRAINT fk_curador_curso_curso
        FOREIGN KEY (id_curso)
        REFERENCES curso(id_curso)
        ON DELETE CASCADE
); 

-- **********************
-- tokens

CREATE TABLE IF NOT EXISTS sessao (
    jti         UUID PRIMARY KEY,
    id_usuario  INTEGER NOT NULL REFERENCES usuario(id_usuario),
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW(),
    expira_em   TIMESTAMP NOT NULL,
    revogado    BOOLEAN NOT NULL DEFAULT FALSE
);


CREATE EXTENSION IF NOT EXISTS pgcrypto;

UPDATE usuario
SET senha = crypt(senha, gen_salt('bf', 10))
WHERE senha NOT LIKE '$2%';

-- **********************

-- tabela deploy 
drop table sessao_;
sel
CREATE TABLE sessao_ (
    jti VARCHAR(255) PRIMARY KEY,
    revogado BOOLEAN DEFAULT FALSE,
    expira_em TIMESTAMP NOT NULL
);

postgresql://afasa_db_user:hA9ojq2QqH7iEcICr48EIOY5UYHf2A71@dpg-dbddev3rjlhs73ct9oeg-a.oregon-postgres.render.com/afasa_db

-- ******************** TABELAS ABAIXO

SELECT id_usuario, cpf, email, senha FROM usuario;
SELECT id_consumidor FROM consumidor;
SELECT motivo, status, pendencia FROM avalia;
SELECT * FROM aula;
SELECT * FROM profissional;
SELECT * FROM post;



SELECT u.nome, po.conteudo, po.informacao 
FROM usuario u  
INNER JOIN post po 
ON u.id_usuario = po.id_post;

SELECT u.nome, p.xp
FROM usuario u
INNER JOIN perfil p 
ON u.id_usuario = p.id_perfil;

SELECT u.nome, p.conteudo, p.data 
FROM usuario u 
INNER JOIN post p
ON u.id_usuario = p.id_post;

SELECT c.nome, c.descricao, c.tempo, a.nome, a.duracao 
FROM curso c 
LEFT JOIN aula a 
ON c.id_curso = a.id_aula;

SELECT a.nome, a.duracao, c.nome 
FROM aula a 
RIGHT JOIN curso c 
ON c.id_curso = a.id_aula;

-- Tornar uma conta PROFISSIONAL
INSERT INTO profissional (id_perfil)
SELECT p.id_perfil FROM perfil p
JOIN usuario u ON u.id_usuario = p.id_usuario
WHERE u.email = 'poco@poco.com';

-- Tornar outra conta CURADORA
INSERT INTO curador (id_perfil)
SELECT p.id_perfil FROM perfil p
JOIN usuario u ON u.id_usuario = p.id_usuario
WHERE u.email = 'postman@postman.com';

select * from usuario;

-- ********************* SEEDS ABAIXO

-- ************
-- tokens
DO $seeds$
BEGIN
    IF EXISTS (SELECT 1 FROM usuario) THEN
        RAISE NOTICE 'Tabela usuario ja tem dados: seeds ignoradas.';
        RETURN;
    END IF;
-- ************

INSERT INTO usuario (cpf, nome, email, senha) VALUES
('11122233344', 'Maria Silva', 'maria.silva@email.com', 'senha123'),
('22233344455', 'João Santos', 'joao.santos@email.com', 'senha456'),
('33344455566', 'Carlos Mendes', 'carlos.mendes@email.com', 'senha789'),
('44455566677', 'Ricardo Silva', 'ricardo@novaroma.com', 'admin123'),
('55566677788', 'Rafael Oliveira', 'rafael@novaroma.com', 'admin456'),
('66677788899', 'Marcos Souza', 'marcos@novaroma.com', 'admin789'),
('77788899900', 'Giseli Lima', 'giseli@novaroma.com', 'admin000'),
('88899900011', 'Ana Costa', 'ana.costa@email.com', 'user123'),
('99900011122', 'Paulo Junior', 'paulo.jr@email.com', 'user456'),
('00011122233', 'Usuario Demo', 'demo@afasa.com', 'demo123');

INSERT INTO perfil (id_usuario, xp) VALUES
(1,1500),(2,800),(3,1200),(4,3000),(5,2500),
(6,2200),(7,2800),(8,450),(9,600),(10,750);

INSERT INTO consumidor (id_perfil, pago) VALUES
(1, TRUE),
(2, TRUE),
(8, FALSE),
(9, TRUE),
(10, FALSE),
(3, TRUE),
(4, TRUE),
(5, FALSE),
(6, TRUE),
(7, FALSE);

INSERT INTO profissional (id_perfil, descricao) VALUES
(1,'Especialista em hortas urbanas e temperos'),
(2,'Chef focado em gastronomia sustentável'),
(3,'Engenheiro Agrônomo com foco em permacultura'),
(4,'Desenvolvedor e entusiasta de agricultura'),
(5,'Consultor de hortas comunitárias'),
(6,'Pesquisador de solos e adubação orgânica'),
(7,'Especialista em Plantas Medicinais'),
(8,'Técnico em Hidroponia residencial'),
(9,'Educador ambiental'),
(10,'Instrutor de compostagem doméstica');

INSERT INTO curador (id_perfil) VALUES
(1),(2),(3),(4),(5),(6),(7),(8),(9),(10);

INSERT INTO categoria_curso (nome) VALUES
('Horta em Casa'),
('Compostagem'),
('Culinária Sustentável'),
('Hidroponia'),
('Controle de Pragas'),
('Frutíferas'),
('Adubação'),
('Iniciante'),
('Avançado'),
('Plantas Ornamentais');

INSERT INTO curso (nome, descricao, tempo, id_categoria) VALUES
('Como Montar Sua Horta em Casa','Passo a passo da escolha ao cultivo','05:00:03',1),
('Horta Orgânica em Casa','Técnicas de manejo orgânico','05:00:00',1),
('Cultivo de Tomates em Vasos','Guia completo para tomates','02:15:00',8),
('Horta Vertical DIY','Monte sua horta em pequenos espaços','03:30:00',8),
('Compostagem para Iniciantes','Transforme lixo em adubo','01:50:00',2),
('Módulo Fazendeiro','Gestão de campo e escala','10:00:00',9),
('Pesto Caseiro Master','Aprenda variações de pesto','01:00:00',3),
('Adubação Orgânica','Guia especializado de solos','02:00:00',7),
('Ervas Aromáticas','Cultive temperos o ano todo','04:20:00',1),
('Microgreens','Colheita rápida e nutritiva','01:30:00',4);

INSERT INTO aula (nome, duracao, id_curso) VALUES
('Escolha do Local','00:15:00',1),
('Preparação do Solo','00:20:00',1),
('Primeira Rega','00:10:00',1),
('Tipos de Sementes','00:12:00',2),
('Adubação Inicial','00:18:00',2),
('Vasos Ideais','00:15:00',3),
('Estruturas de Madeira','00:30:00',4),
('O Ciclo do Adubo','00:25:00',5),
('Manejo de Pragas','00:40:00',6),
('Colhendo Manjericão','00:05:00',7);

INSERT INTO post (conteudo, data, informacao, id_perfil) VALUES
('Minha primeira colheita de alface!','2024-05-25','Hortas',1),
('Receita de salada fresca da horta','2024-05-26','Pratos',2),
('Dúvida: Minhas folhas estão amareladas','2024-05-27','Hortas',8),
('Olha esse manjericão gigante! ಠ_ಠ ','2024-05-28','Hortas',3),
('Almoço de hoje 100% orgânico','2024-05-29','Pratos',1),
('Dica de vaso autoirrigável','2024-05-29','Hortas',10),
('Composteira funcionando a todo vapor','2024-05-20','Hortas',6),
('Colheita de morangos suspensos','2024-05-21','Hortas',9),
('Pesto fresco feito agora','2024-05-22','Pratos',2),
('Horta vertical finalizada!','2024-05-23','Hortas',3);

INSERT INTO planta (nome, descricao, categoria) VALUES
('Manjericão','Planta aromática para temperos','Ervas'),
('Tomate Cereja','Ideal para vasos e pequenos espaços','Frutos'),
('Alface','Fácil cultivo e crescimento rápido','Hortaliças'),
('Cebolinha','Resistente e perene','Temperos'),
('Hortelã','Planta invasora, melhor em vasos separados','Chás'),
('Morango','Cultivo em solo rico e drenado','Frutos'),
('Alecrim','Necessita de sol pleno e pouca água','Ervas'),
('Pimenta Malagueta','Planta de clima quente','Temperos'),
('Salsa','Rica em ferro, prefere meia sombra','Temperos'),
('Espada de São Jorge','Planta ornamental clássica','Ornamental');

INSERT INTO saldo (data, status, valor) VALUES
('2024-05-20','Aprovado',234.10),
('2024-05-21','Aprovado',91.70),
('2024-05-22','Em Revisão',0.00),
('2024-05-23','Aprovado',150.00),
('2024-05-24','Rejeitado',0.00),
('2024-05-25','Aprovado',45.00),
('2024-05-26','Aprovado',120.50),
('2024-05-27','Em Revisão',0.00),
('2024-05-28','Aprovado',300.00),
('2024-05-29','Aprovado',10.00);

INSERT INTO avalia (data, motivo, status, pendencia, id_post) VALUES
('2024-05-25','Conteúdo excelente','Aprovado','Nenhuma',1),
('2024-05-26','Receita bem detalhada','Aprovado','Nenhuma',2),
('2024-05-27','Aguardando ajuste na foto','Pendente','Foto sem qualidade',3),
('2024-05-28','Spam detectado','Rejeitado','Informativo falso',4),
('2024-05-29','Informações imprecisas sobre toxicidade','Rejeitado','Necessita consulta veterinário',10),
('2024-05-10','Bom conteúdo','Aprovado','Nenhuma',5),
('2024-05-11','Linguagem imprópria','Rejeitado','Moderação necessária',6),
('2024-05-12','Conteúdo duplicado','Rejeitado','Já postado',7),
('2024-05-13','Dica muito útil','Aprovado','Nenhuma',8),
('2024-05-14','Falta referências','Pendente','Adicionar fonte',9);

INSERT INTO consumidor_curso (id_consumidor, id_curso) VALUES
(1,1),(1,2),(2,3),(3,4),(4,5),
(5,6),(6,7),(7,8),(8,9),(9,10);

INSERT INTO post_planta (id_post, id_planta) VALUES
(1,3),(2,1),(3,2),(4,1),(5,9),
(6,4),(7,5),(8,6),(9,1),(10,4);

INSERT INTO curso_planta (id_curso, id_planta) VALUES
(1,3),(1,4),(2,3),(2,9),(3,2),(4,1),(5,5),(6,6),(7,1),(8,7),(9,4),(9,1),(9,7),(10,3),(10,9);

INSERT INTO curador_curso (id_perfil, id_curso) VALUES
(1,1),(2,2),(3,3),(4,4),(5,5),(6,6),(7,7),(8,8),(9,9),(10,10),(1,9),(2,7),(3,8),(4,1),(5,2);

END
$seeds$;


-- MEU ESPAÇO: foto e favoritos (migração idempotente; não remove dados).
ALTER TABLE perfil ADD COLUMN IF NOT EXISTS foto_perfil BYTEA;
ALTER TABLE perfil ADD COLUMN IF NOT EXISTS foto_tipo VARCHAR(20);
CREATE TABLE IF NOT EXISTS curso_favorito (
    id_perfil INT NOT NULL REFERENCES perfil(id_perfil) ON DELETE CASCADE,
    id_curso INT NOT NULL REFERENCES curso(id_curso) ON DELETE CASCADE,
    PRIMARY KEY (id_perfil, id_curso)
);
CREATE TABLE IF NOT EXISTS aula_favorita (
    id_perfil INT NOT NULL REFERENCES perfil(id_perfil) ON DELETE CASCADE,
    id_aula INT NOT NULL REFERENCES aula(id_aula) ON DELETE CASCADE,
    PRIMARY KEY (id_perfil, id_aula)
);

-- alterar primeiro
ALTER TABLE perfil 
ADD COLUMN IF NOT EXISTS foto_perfil BYTEA,
ADD COLUMN IF NOT EXISTS foto_tipo VARCHAR(50);
-- 1°
ALTER TABLE sessao 
DROP CONSTRAINT sessao_id_usuario_fkey,
ADD CONSTRAINT sessao_id_usuario_fkey 
    FOREIGN KEY (id_usuario) 
    REFERENCES usuario(id_usuario) 
    ON DELETE CASCADE;

-- 2°
SELECT 
    conrelid::regclass AS tabela, 
    conname AS restricao, 
    pg_get_constraintdef(oid) AS definicao 
FROM pg_constraint 
WHERE contype = 'f' 
  AND connamespace = 'public'::regnamespace 
ORDER BY conrelid::regclass::text, conname;


SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'perfil' 
  AND column_name IN ('foto_perfil', 'foto_tipo');


-- ****
CREATE TABLE IF NOT EXISTS material (
    id_material INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo VARCHAR(100) NOT NULL,
    tipo VARCHAR(10) NOT NULL
        CHECK (tipo IN ('video', 'pdf', 'link')),
    url VARCHAR(500) NOT NULL,
    id_curso INT NOT NULL,
    id_aula INT NULL,
    CONSTRAINT fk_material_curso
        FOREIGN KEY (id_curso)
        REFERENCES curso(id_curso)
        ON DELETE CASCADE,
    CONSTRAINT fk_material_aula
        FOREIGN KEY (id_aula)
        REFERENCES aula(id_aula)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_material_curso
    ON material (id_curso);

CREATE INDEX IF NOT EXISTS idx_material_aula
    ON material (id_aula);

    -- Migrações ******************************👀👀👀

-- *********************************** 001
-- Migração incremental para o esquema efetivamente usado pelo backend.
-- Executar depois de 000_estrutura.sql. Não contém dados de exemplo.
BEGIN;
ALTER TABLE material ADD COLUMN IF NOT EXISTS arquivo BYTEA;
ALTER TABLE material ADD COLUMN IF NOT EXISTS arquivo_nome VARCHAR(255);
ALTER TABLE material ADD COLUMN IF NOT EXISTS arquivo_tipo VARCHAR(100);
ALTER TABLE material ALTER COLUMN url DROP NOT NULL;
ALTER TABLE material ADD COLUMN IF NOT EXISTS descricao TEXT;
ALTER TABLE aula ADD COLUMN IF NOT EXISTS descricao TEXT;
-- Garante exclusão de sessão por cascata, preservando o contrato de exclusão de conta.
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='sessao'::regclass AND conname='sessao_id_usuario_fkey' AND confdeltype <> 'c') THEN
        ALTER TABLE sessao DROP CONSTRAINT sessao_id_usuario_fkey;
        ALTER TABLE sessao ADD CONSTRAINT sessao_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE;
    END IF;
END $$;

-- Registro explícito de conclusão; inscrição existente é a origem do vínculo.
CREATE UNIQUE INDEX IF NOT EXISTS uq_aula_curso ON aula(id_aula,id_curso);
CREATE TABLE IF NOT EXISTS aula_concluida (
    id_consumidor INT NOT NULL,
    id_curso INT NOT NULL,
    id_aula INT NOT NULL,
    concluida_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id_consumidor,id_aula),
    FOREIGN KEY (id_aula,id_curso) REFERENCES aula(id_aula,id_curso) ON DELETE CASCADE,
    FOREIGN KEY (id_consumidor,id_curso) REFERENCES consumidor_curso(id_consumidor,id_curso) ON DELETE CASCADE
);
-- Interações de usuários com publicações.
CREATE TABLE IF NOT EXISTS post_curtida (
    id_post INT NOT NULL REFERENCES post(id_post) ON DELETE CASCADE,
    id_perfil INT NOT NULL REFERENCES perfil(id_perfil) ON DELETE CASCADE,
    PRIMARY KEY (id_post,id_perfil)
);
CREATE TABLE IF NOT EXISTS post_comentario (
    id_comentario INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_post INT NOT NULL REFERENCES post(id_post) ON DELETE CASCADE,
    id_perfil INT NOT NULL REFERENCES perfil(id_perfil) ON DELETE CASCADE,
    conteudo TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS notificacao (
    id_notificacao INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_perfil INT NOT NULL REFERENCES perfil(id_perfil) ON DELETE CASCADE,
    mensagem TEXT NOT NULL,
    id_post INT REFERENCES post(id_post) ON DELETE CASCADE,
    lida BOOLEAN NOT NULL DEFAULT FALSE,
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Minimundo: um curador por post, várias avaliações; cursos podem ter vários curadores.
-- Avaliações antigas ficam sem atribuição conhecida; não inventamos o autor histórico.
ALTER TABLE avalia ADD COLUMN IF NOT EXISTS id_curador INT REFERENCES curador(id_perfil) ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS avaliacao_curso (
    id_avaliacao INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_perfil INT NOT NULL,
    id_curso INT NOT NULL,
    data DATE NOT NULL DEFAULT CURRENT_DATE,
    motivo TEXT,
    status VARCHAR(20) NOT NULL CHECK (status IN ('Aprovado','Rejeitado','Pendente')),
    FOREIGN KEY (id_perfil,id_curso) REFERENCES curador_curso(id_perfil,id_curso) ON DELETE CASCADE
);
-- Registro de acessos reais autenticados aos cursos, sem cálculo de receita.
CREATE TABLE IF NOT EXISTS curso_visualizacao (
    id_visualizacao INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_curso INT NOT NULL REFERENCES curso(id_curso) ON DELETE CASCADE,
    id_perfil INT REFERENCES perfil(id_perfil) ON DELETE SET NULL,
    visualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Tokens de uso único: apenas o hash é persistido. Sem serviço de entrega fictício.
CREATE TABLE IF NOT EXISTS senha_recuperacao (
    token_hash CHAR(64) PRIMARY KEY,
    id_usuario INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    expira_em TIMESTAMPTZ NOT NULL
);
COMMIT;

-- **********************************👀👀 002
-- Incremental. Execute explicitamente numa cópia, nunca reaplique 000/001.
BEGIN;
SELECT pg_advisory_xact_lock(19681206, 2);

ALTER TABLE public.perfil ADD COLUMN IF NOT EXISTS tema varchar(6)
    CHECK (tema IN ('claro', 'escuro'));

ALTER TABLE public.curso ADD COLUMN IF NOT EXISTS status_publicacao varchar(20);
ALTER TABLE public.post ADD COLUMN IF NOT EXISTS status_publicacao varchar(20);

-- A ausência de revisão antiga não prova rejeição: mantém a publicação legada.
-- Quando há avaliação, respeita a última decisão registrada pelo ID sequencial.
UPDATE public.curso c SET status_publicacao = COALESCE(
    (SELECT a.status FROM public.avaliacao_curso a WHERE a.id_curso=c.id_curso
     ORDER BY a.id_avaliacao DESC LIMIT 1), 'Legado')
WHERE c.status_publicacao IS NULL;
UPDATE public.post p SET status_publicacao = COALESCE(
    (SELECT a.status FROM public.avalia a WHERE a.id_post=p.id_post
     ORDER BY a.id_avalia DESC LIMIT 1), 'Legado')
WHERE p.status_publicacao IS NULL;
ALTER TABLE public.curso ALTER COLUMN status_publicacao SET DEFAULT 'Pendente',
    ALTER COLUMN status_publicacao SET NOT NULL;
ALTER TABLE public.post ALTER COLUMN status_publicacao SET DEFAULT 'Pendente',
    ALTER COLUMN status_publicacao SET NOT NULL;
DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='public.curso'::regclass AND conname='curso_status_publicacao_check') THEN
        ALTER TABLE public.curso ADD CONSTRAINT curso_status_publicacao_check
            CHECK (status_publicacao IN ('Legado','Pendente','Aprovado','Rejeitado'));
    END IF;
    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='public.post'::regclass AND conname='post_status_publicacao_check') THEN
        ALTER TABLE public.post ADD CONSTRAINT post_status_publicacao_check
            CHECK (status_publicacao IN ('Legado','Pendente','Aprovado','Rejeitado'));
    END IF;
END $$;

-- A atribuição histórica pertence ao perfil, mesmo depois da revogação do papel.
ALTER TABLE public.curador_curso DROP CONSTRAINT IF EXISTS fk_curador_curso_curador;
ALTER TABLE public.curador_curso ADD CONSTRAINT fk_curador_curso_curador
    FOREIGN KEY (id_perfil) REFERENCES public.perfil(id_perfil) ON DELETE CASCADE;
ALTER TABLE public.avalia DROP CONSTRAINT IF EXISTS avalia_id_curador_fkey;
ALTER TABLE public.avalia ADD CONSTRAINT avalia_id_curador_fkey
    FOREIGN KEY (id_curador) REFERENCES public.perfil(id_perfil) ON DELETE SET NULL;

-- Uma linha de controle serializa o contador, inclusive em REPEATABLE READ.
-- A segunda transação espera/reavalia o UPDATE ou recebe erro de serialização.
CREATE TABLE IF NOT EXISTS public.curadoria_controle (
    unico boolean PRIMARY KEY DEFAULT true CHECK (unico),
    ativos integer NOT NULL CHECK (ativos >= 0)
);
LOCK TABLE public.curador IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.curadoria_controle(unico,ativos)
    SELECT true,count(*) FROM public.curador
    ON CONFLICT (unico) DO UPDATE SET ativos=EXCLUDED.ativos;

CREATE OR REPLACE FUNCTION public.afasa_proteger_curadores() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP='INSERT' THEN
        UPDATE public.curadoria_controle SET ativos=ativos+1 WHERE unico;
        RETURN NEW;
    ELSIF TG_OP='DELETE' THEN
        UPDATE public.curadoria_controle SET ativos=ativos-1 WHERE unico AND ativos>1;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Não é permitido remover o último curador ativo.' USING ERRCODE='23514';
        END IF;
        RETURN OLD;
    ELSE
        RAISE EXCEPTION 'Não altere IDs nem esvazie curador. Use a rotina administrativa.' USING ERRCODE='23514';
    END IF;
END $$;
DROP TRIGGER IF EXISTS afasa_curador_contador ON public.curador;
CREATE TRIGGER afasa_curador_contador AFTER INSERT ON public.curador
    FOR EACH ROW EXECUTE FUNCTION public.afasa_proteger_curadores();
DROP TRIGGER IF EXISTS afasa_curador_ultimo ON public.curador;
CREATE TRIGGER afasa_curador_ultimo BEFORE DELETE OR UPDATE ON public.curador
    FOR EACH ROW EXECUTE FUNCTION public.afasa_proteger_curadores();
DROP TRIGGER IF EXISTS afasa_curador_truncate ON public.curador;
CREATE TRIGGER afasa_curador_truncate BEFORE TRUNCATE ON public.curador
    FOR EACH STATEMENT EXECUTE FUNCTION public.afasa_proteger_curadores();

-- SECURITY INVOKER: exige as permissões reais da conexão administrativa.
-- Não existe endpoint HTTP de revogação. O primeiro curador também é administrativo.
CREATE OR REPLACE FUNCTION public.afasa_revogar_curador(perfil_alvo integer) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE removidos integer;
BEGIN
    DELETE FROM public.curador WHERE id_perfil=perfil_alvo;
    GET DIAGNOSTICS removidos=ROW_COUNT;
    RETURN removidos>0;
END $$;
REVOKE EXECUTE ON FUNCTION public.afasa_revogar_curador(integer) FROM PUBLIC;
COMMIT;

-- *********************************88 003
-- Aplicar depois da 002. Não cria nem remove contas, posts ou avaliações.
BEGIN;
SELECT pg_advisory_xact_lock(19681206, 3);
ALTER TABLE public.post DROP CONSTRAINT IF EXISTS post_status_publicacao_check;
ALTER TABLE public.post ADD CONSTRAINT post_status_publicacao_check
    CHECK (status_publicacao IN ('Legado','Pendente','Aprovado','Rejeitado','Publicado'));
ALTER TABLE public.post ALTER COLUMN status_publicacao SET DEFAULT 'Publicado';
UPDATE public.post SET status_publicacao='Publicado' WHERE status_publicacao<>'Publicado';
COMMIT;

-- *************** 004
-- Depois da 003. Preserva a situação das aulas já existentes conforme o curso.
BEGIN;
SELECT pg_advisory_xact_lock(19681206, 4);
ALTER TABLE public.aula ADD COLUMN IF NOT EXISTS status_publicacao varchar(20);
UPDATE public.aula a SET status_publicacao=c.status_publicacao
FROM public.curso c WHERE c.id_curso=a.id_curso AND a.status_publicacao IS NULL;
ALTER TABLE public.aula ALTER COLUMN status_publicacao SET DEFAULT 'Pendente',
    ALTER COLUMN status_publicacao SET NOT NULL;
DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='public.aula'::regclass AND conname='aula_status_publicacao_check') THEN
        ALTER TABLE public.aula ADD CONSTRAINT aula_status_publicacao_check
            CHECK(status_publicacao IN ('Legado','Pendente','Aprovado','Rejeitado'));
    END IF;
END $$;
ALTER TABLE public.avaliacao_curso ADD COLUMN IF NOT EXISTS escopo varchar(10) NOT NULL DEFAULT 'curso'
    CHECK(escopo IN ('curso','aulas'));
COMMIT;

-- ******************** 005
-- Depois de 004. Somente alterações incrementais; registros antigos não recebem categoria.
BEGIN;
SELECT pg_advisory_xact_lock(19681206, 5);
ALTER TABLE perfil ADD COLUMN IF NOT EXISTS notificacoes_ativas boolean NOT NULL DEFAULT true;
ALTER TABLE post ADD COLUMN IF NOT EXISTS categoria varchar(100);
CREATE TABLE IF NOT EXISTS post_foto (
 id_foto int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id_post int NOT NULL REFERENCES post(id_post) ON DELETE CASCADE,
 tipo varchar(20) NOT NULL CHECK (tipo IN ('image/jpeg','image/png','image/webp')),
 arquivo bytea NOT NULL CHECK (octet_length(arquivo) BETWEEN 1 AND 2097152)
);
CREATE INDEX IF NOT EXISTS post_foto_post_idx ON post_foto(id_post);
ALTER TABLE notificacao ADD COLUMN IF NOT EXISTS id_curso int REFERENCES curso(id_curso) ON DELETE SET NULL;
ALTER TABLE notificacao ADD COLUMN IF NOT EXISTS id_aula int REFERENCES aula(id_aula) ON DELETE SET NULL;
ALTER TABLE notificacao ADD COLUMN IF NOT EXISTS id_comentario int REFERENCES post_comentario(id_comentario) ON DELETE SET NULL;
-- Conserva o tipo do destino mesmo quando o recurso é excluído.
ALTER TABLE notificacao ADD COLUMN IF NOT EXISTS tipo_destino varchar(12);
ALTER TABLE aula ADD COLUMN IF NOT EXISTS marco_visualizacoes_10 boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS aula_visualizacao (
 id_evento uuid PRIMARY KEY,
 id_aula int NOT NULL REFERENCES aula(id_aula) ON DELETE CASCADE,
 id_perfil int REFERENCES perfil(id_perfil) ON DELETE SET NULL,
 visualizada_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS aula_visualizacao_aula_idx ON aula_visualizacao(id_aula);
COMMIT;
-- ************ 006
-- Depois de 005. Mantém posts existentes e só acrescenta o título opcional.
BEGIN;
SELECT pg_advisory_xact_lock(19681206, 6);
ALTER TABLE post ADD COLUMN IF NOT EXISTS titulo varchar(30);
COMMIT;
