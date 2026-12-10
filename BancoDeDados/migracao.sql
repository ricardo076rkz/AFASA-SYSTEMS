-- :**********
-- Migrações ******************************👀👀👀

-- *********************************** 001
-- Migração incremental para o esquema efetivamente usado pelo backend.
-- Executar depois de 000_estrutura.sql. Não contém dados de exemplo.
BEGIN;

ALTER TABLE material ADD COLUMN IF NOT EXISTS arquivo BYTEA;

ALTER TABLE material
ADD COLUMN IF NOT EXISTS arquivo_nome VARCHAR(255);

ALTER TABLE material
ADD COLUMN IF NOT EXISTS arquivo_tipo VARCHAR(100);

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
CREATE UNIQUE INDEX IF NOT EXISTS uq_aula_curso ON aula (id_aula, id_curso);

CREATE TABLE IF NOT EXISTS aula_concluida (
    id_consumidor INT NOT NULL,
    id_curso INT NOT NULL,
    id_aula INT NOT NULL,
    concluida_em TIMESTAMPTZ NOT NULL DEFAULT NOW (),
    PRIMARY KEY (id_consumidor, id_aula),
    FOREIGN KEY (id_aula, id_curso) REFERENCES aula (id_aula, id_curso) ON DELETE CASCADE,
    FOREIGN KEY (id_consumidor, id_curso) REFERENCES consumidor_curso (id_consumidor, id_curso) ON DELETE CASCADE
);
-- Interações de usuários com publicações.
CREATE TABLE IF NOT EXISTS post_curtida (
    id_post INT NOT NULL REFERENCES post (id_post) ON DELETE CASCADE,
    id_perfil INT NOT NULL REFERENCES perfil (id_perfil) ON DELETE CASCADE,
    PRIMARY KEY (id_post, id_perfil)
);

CREATE TABLE IF NOT EXISTS post_comentario (
    id_comentario INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_post INT NOT NULL REFERENCES post (id_post) ON DELETE CASCADE,
    id_perfil INT NOT NULL REFERENCES perfil (id_perfil) ON DELETE CASCADE,
    conteudo TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW ()
);

CREATE TABLE IF NOT EXISTS notificacao (
    id_notificacao INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_perfil INT NOT NULL REFERENCES perfil (id_perfil) ON DELETE CASCADE,
    mensagem TEXT NOT NULL,
    id_post INT REFERENCES post (id_post) ON DELETE CASCADE,
    lida BOOLEAN NOT NULL DEFAULT FALSE,
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW ()
);
-- Minimundo: um curador por post, várias avaliações; cursos podem ter vários curadores.
-- Avaliações antigas ficam sem atribuição conhecida; não inventamos o autor histórico.
ALTER TABLE avalia
ADD COLUMN IF NOT EXISTS id_curador INT REFERENCES curador (id_perfil) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS avaliacao_curso (
    id_avaliacao INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_perfil INT NOT NULL,
    id_curso INT NOT NULL,
    data DATE NOT NULL DEFAULT CURRENT_DATE,
    motivo TEXT,
    status VARCHAR(20) NOT NULL CHECK (
        status IN (
            'Aprovado',
            'Rejeitado',
            'Pendente'
        )
    ),
    FOREIGN KEY (id_perfil, id_curso) REFERENCES curador_curso (id_perfil, id_curso) ON DELETE CASCADE
);
-- Registro de acessos reais autenticados aos cursos, sem cálculo de receita.
CREATE TABLE IF NOT EXISTS curso_visualizacao (
    id_visualizacao INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_curso INT NOT NULL REFERENCES curso (id_curso) ON DELETE CASCADE,
    id_perfil INT REFERENCES perfil (id_perfil) ON DELETE SET NULL,
    visualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW ()
);
-- Tokens de uso único: apenas o hash é persistido. Sem serviço de entrega fictício.
CREATE TABLE IF NOT EXISTS senha_recuperacao (
    token_hash CHAR(64) PRIMARY KEY,
    id_usuario INT NOT NULL REFERENCES usuario (id_usuario) ON DELETE CASCADE,
    expira_em TIMESTAMPTZ NOT NULL
);

COMMIT;

-- **********************************👀👀 002
-- Incremental. Execute explicitamente numa cópia, nunca reaplique 000/001.
BEGIN;

SELECT pg_advisory_xact_lock (19681206, 2);

ALTER TABLE public.perfil
ADD COLUMN IF NOT EXISTS tema varchar(6) CHECK (tema IN ('claro', 'escuro'));

ALTER TABLE public.curso
ADD COLUMN IF NOT EXISTS status_publicacao varchar(20);

ALTER TABLE public.post
ADD COLUMN IF NOT EXISTS status_publicacao varchar(20);

-- A ausência de revisão antiga não prova rejeição: mantém a publicação legada.
-- Quando há avaliação, respeita a última decisão registrada pelo ID sequencial.
UPDATE public.curso c
SET
    status_publicacao = COALESCE(
        (
            SELECT a.status
            FROM public.avaliacao_curso a
            WHERE
                a.id_curso = c.id_curso
            ORDER BY a.id_avaliacao DESC
            LIMIT 1
        ),
        'Legado'
    )
WHERE
    c.status_publicacao IS NULL;

UPDATE public.post p
SET
    status_publicacao = COALESCE(
        (
            SELECT a.status
            FROM public.avalia a
            WHERE
                a.id_post = p.id_post
            ORDER BY a.id_avalia DESC
            LIMIT 1
        ),
        'Legado'
    )
WHERE
    p.status_publicacao IS NULL;

ALTER TABLE public.curso ALTER COLUMN status_publicacao
SET
    DEFAULT 'Pendente',
    ALTER COLUMN status_publicacao
SET
    NOT NULL;

ALTER TABLE public.post ALTER COLUMN status_publicacao
SET
    DEFAULT 'Pendente',
    ALTER COLUMN status_publicacao
SET
    NOT NULL;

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
ALTER TABLE public.curador_curso
DROP CONSTRAINT IF EXISTS fk_curador_curso_curador;

ALTER TABLE public.curador_curso
ADD CONSTRAINT fk_curador_curso_curador FOREIGN KEY (id_perfil) REFERENCES public.perfil (id_perfil) ON DELETE CASCADE;

ALTER TABLE public.avalia
DROP CONSTRAINT IF EXISTS avalia_id_curador_fkey;

ALTER TABLE public.avalia
ADD CONSTRAINT avalia_id_curador_fkey FOREIGN KEY (id_curador) REFERENCES public.perfil (id_perfil) ON DELETE SET NULL;

-- Uma linha de controle serializa o contador, inclusive em REPEATABLE READ.
-- A segunda transação espera/reavalia o UPDATE ou recebe erro de serialização.
CREATE TABLE IF NOT EXISTS public.curadoria_controle (
    unico boolean PRIMARY KEY DEFAULT true CHECK (unico),
    ativos integer NOT NULL CHECK (ativos >= 0)
);

LOCK TABLE public.curador IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO
    public.curadoria_controle (unico, ativos)
SELECT true, count(*)
FROM public.curador
ON CONFLICT (unico) DO
UPDATE
SET
    ativos = EXCLUDED.ativos;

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

REVOKE EXECUTE ON FUNCTION public.afasa_revogar_curador (integer)
FROM PUBLIC;

COMMIT;

-- *********************************88 003
-- Aplicar depois da 002. Não cria nem remove contas, posts ou avaliações.
BEGIN;

SELECT pg_advisory_xact_lock (19681206, 3);

ALTER TABLE public.post
DROP CONSTRAINT IF EXISTS post_status_publicacao_check;

ALTER TABLE public.post
ADD CONSTRAINT post_status_publicacao_check CHECK (
    status_publicacao IN (
        'Legado',
        'Pendente',
        'Aprovado',
        'Rejeitado',
        'Publicado'
    )
);

ALTER TABLE public.post ALTER COLUMN status_publicacao
SET
    DEFAULT 'Publicado';

UPDATE public.post
SET
    status_publicacao = 'Publicado'
WHERE
    status_publicacao <> 'Publicado';

COMMIT;

-- *************** 004
-- Depois da 003. Preserva a situação das aulas já existentes conforme o curso.
BEGIN;

SELECT pg_advisory_xact_lock (19681206, 4);

ALTER TABLE public.aula
ADD COLUMN IF NOT EXISTS status_publicacao varchar(20);

UPDATE public.aula a
SET
    status_publicacao = c.status_publicacao
FROM public.curso c
WHERE
    c.id_curso = a.id_curso
    AND a.status_publicacao IS NULL;

ALTER TABLE public.aula ALTER COLUMN status_publicacao
SET
    DEFAULT 'Pendente',
    ALTER COLUMN status_publicacao
SET
    NOT NULL;

DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='public.aula'::regclass AND conname='aula_status_publicacao_check') THEN
        ALTER TABLE public.aula ADD CONSTRAINT aula_status_publicacao_check
            CHECK(status_publicacao IN ('Legado','Pendente','Aprovado','Rejeitado'));
    END IF;
END $$;

ALTER TABLE public.avaliacao_curso
ADD COLUMN IF NOT EXISTS escopo varchar(10) NOT NULL DEFAULT 'curso' CHECK (escopo IN ('curso', 'aulas'));

COMMIT;

-- ******************** 005
-- Depois de 004. Somente alterações incrementais; registros antigos não recebem categoria.
BEGIN;

SELECT pg_advisory_xact_lock (19681206, 5);

ALTER TABLE perfil
ADD COLUMN IF NOT EXISTS notificacoes_ativas boolean NOT NULL DEFAULT true;

ALTER TABLE post ADD COLUMN IF NOT EXISTS categoria varchar(100);

CREATE TABLE IF NOT EXISTS post_foto (
    id_foto int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_post int NOT NULL REFERENCES post (id_post) ON DELETE CASCADE,
    tipo varchar(20) NOT NULL CHECK (
        tipo IN (
            'image/jpeg',
            'image/png',
            'image/webp'
        )
    ),
    arquivo bytea NOT NULL CHECK (
        octet_length (arquivo) BETWEEN 1 AND 2097152
    )
);

CREATE INDEX IF NOT EXISTS post_foto_post_idx ON post_foto (id_post);

ALTER TABLE notificacao
ADD COLUMN IF NOT EXISTS id_curso int REFERENCES curso (id_curso) ON DELETE SET NULL;

ALTER TABLE notificacao
ADD COLUMN IF NOT EXISTS id_aula int REFERENCES aula (id_aula) ON DELETE SET NULL;

ALTER TABLE notificacao
ADD COLUMN IF NOT EXISTS id_comentario int REFERENCES post_comentario (id_comentario) ON DELETE SET NULL;
-- Conserva o tipo do destino mesmo quando o recurso é excluído.
ALTER TABLE notificacao
ADD COLUMN IF NOT EXISTS tipo_destino varchar(12);

ALTER TABLE aula
ADD COLUMN IF NOT EXISTS marco_visualizacoes_10 boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS aula_visualizacao (
    id_evento uuid PRIMARY KEY,
    id_aula int NOT NULL REFERENCES aula (id_aula) ON DELETE CASCADE,
    id_perfil int REFERENCES perfil (id_perfil) ON DELETE SET NULL,
    visualizada_em timestamptz NOT NULL DEFAULT now ()
);

CREATE INDEX IF NOT EXISTS aula_visualizacao_aula_idx ON aula_visualizacao (id_aula);

COMMIT;

-- ************ 006
-- Depois de 005. Mantém posts existentes e só acrescenta o título opcional.
BEGIN;
SELECT pg_advisory_xact_lock(19681206, 6);
ALTER TABLE post ADD COLUMN IF NOT EXISTS titulo varchar(30);
COMMIT;
