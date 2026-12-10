// Password Toggle
function togglePassword(inputId) {
    try {
        const input = document.getElementById(inputId);
        if (!input) return;

        const button = input.nextElementSibling;

        if (input.type === 'password') {
            input.type = 'text';
            if (button) button.textContent = '🙈';
        } else {
            input.type = 'password';
            if (button) button.textContent = '👁️';
        }
    } catch (error) {
        console.error('Error in togglePassword:', error);
    }
}

// Search Functionality - Enhanced
function toggleSearch() {
    try {
        const searchContainer = document.getElementById('search-container');
        if (searchContainer) {
            searchContainer.classList.toggle('hidden');
            if (!searchContainer.classList.contains('hidden')) {
                const searchInput = document.getElementById('course-search');
                if (searchInput) {
                    searchInput.focus();
                    searchInput.value = '';
                    // Reset all courses to visible
                    document.querySelectorAll('.course-card').forEach(course => {
                        course.style.display = 'block';
                    });
                }
            }
        }
    } catch (error) {
        console.error('Error in toggleSearch:', error);
    }
}

function searchCourses() {
    try {
        const query = document.getElementById('course-search')?.value.toLowerCase() || '';
        const courses = document.querySelectorAll('.course-card');
        let foundCount = 0;

        courses.forEach(course => {
            const title = course.querySelector('.course-title')?.textContent.toLowerCase() || '';
            const meta = course.querySelector('.course-meta')?.textContent.toLowerCase() || '';

            if (title.includes(query) || meta.includes(query) || query === '') {
                course.style.display = 'block';
                foundCount++;
                // Add highlight animation
                course.style.animation = 'fadeIn 0.3s ease';
            } else {
                course.style.display = 'none';
            }
        });

        // Show no results message
        let noResultsMsg = document.getElementById('no-results-message');
        if (foundCount === 0 && query !== '') {
            if (!noResultsMsg) {
                noResultsMsg = document.createElement('div');
                noResultsMsg.id = 'no-results-message';
                noResultsMsg.style.cssText = 'text-align: center; padding: 40px 20px; color: var(--gray);';
                noResultsMsg.innerHTML = `
                    <div style="font-size: 48px; margin-bottom: 16px;">🔍</div>
                    <div style="font-size: 18px; margin-bottom: 8px;">Nenhum curso encontrado</div>
                    <div style="font-size: 14px;">Tente buscar com outros termos</div>
                `;
                document.querySelector('.section')?.appendChild(noResultsMsg);
            }
            noResultsMsg.style.display = 'block';
        } else if (noResultsMsg) {
            noResultsMsg.style.display = 'none';
        }
    } catch (error) {
        console.error('Error in searchCourses:', error);
    }
}

// Clear search
function clearSearch() {
    try {
        const searchInput = document.getElementById('course-search');
        if (searchInput) {
            searchInput.value = '';
            searchCourses();
            const clearBtn = document.getElementById('clear-search-btn');
            if (clearBtn) clearBtn.style.display = 'none';
        }
    } catch (error) {
        console.error('Error in clearSearch:', error);
    }
}

// Modal Functions
function showModal(modalId) {
    try {
        console.log('showModal called with:', modalId);
        const modal = document.getElementById(modalId);
        if (modal) {
            if (modalId === 'notifications-modal' && !window.exigirLogin()) return;
            modal.classList.add('active');
            if (modalId === 'notifications-modal') carregarNotificacoes();
            document.body.style.overflow = 'hidden';
            console.log('Modal opened:', modalId);
        } else {
            console.error('Modal not found:', modalId);
        }
    } catch (error) {
        console.error('Error in showModal:', error);
    }
}

function closeModal(modalId) {
    try {
        console.log('closeModal called with:', modalId);
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = 'auto';
            console.log('Modal closed:', modalId);
        }
    } catch (error) {
        console.error('Error in closeModal:', error);
    }
}

// FAQ Toggle
function toggleFAQ(button) {
    try {
        const faqItem = button.closest('.faq-item');
        const isExpanded = faqItem.classList.contains('expanded');

        // Close all other FAQs
        document.querySelectorAll('.faq-item').forEach(item => {
            item.classList.remove('expanded');
        });

        // Toggle current FAQ
        if (!isExpanded) {
            faqItem.classList.add('expanded');
        }
    } catch (error) {
        console.error('Error in toggleFAQ:', error);
    }
}

// Post Filtering
function filterPosts(category) {
    try {
        const posts = document.querySelectorAll('.post-card');
        const buttons = document.querySelectorAll('.filter-btn');

        // Update active button
        buttons.forEach(btn => btn.classList.remove('active'));
        event.target.classList.add('active');

        // Filter posts
        posts.forEach(post => {
            if (category === 'todos') {
                post.style.display = 'block';
            } else if (category === 'pratos' && post.dataset.category === 'prato') {
                post.style.display = 'block';
            } else if (category === 'hortas' && post.dataset.category === 'horta') {
                post.style.display = 'block';
            } else {
                post.style.display = 'none';
            }
        });
    } catch (error) {
        console.error('Error in filterPosts:', error);
    }
}

// Like Toggle
function toggleLike(button) {
    try {
        button.classList.toggle('liked');
        const countSpan = button.querySelector('span:last-child');
        if (!countSpan) return;

        let count = parseInt(countSpan.textContent);

        if (button.classList.contains('liked')) {
            countSpan.textContent = count + 1;
        } else {
            countSpan.textContent = count - 1;
        }
    } catch (error) {
        console.error('Error in toggleLike:', error);
    }
}

// Create Post
async function createPost(e) {
    e.preventDefault();
    if (!window.exigirLogin()) return;
    const botao = e.currentTarget.querySelector('button[type="submit"]');
    if (botao.disabled) return;

    const conteudo = document.getElementById('post-descricao').value.trim();
    const titulo = document.getElementById('post-titulo').value.trim();
    if (!conteudo) {
        alert('Escreva o conteúdo do post.');
        return;
    }

    botao.disabled = true;
    try {
        await api.post('/posts', document.getElementById('post-fotos') ? window.afasaPosts.dadosCriacao(conteudo, { titulo }) : { conteudo, titulo });
        alert('Post publicado com sucesso!');
        window.location.href = 'community.html';
    } catch (erro) {
        if (!tratarSessaoExpirada(erro)) {
            alert(mensagemErroApi(erro, 'Não foi possível publicar o post.'));
        }
    } finally {
        botao.disabled = false;
    }
}

// Carregar categorias no <select> da tela de criar curso (GET /api/categorias)
async function carregarCategorias() {
    const select = document.getElementById('curso-categoria');
    if (!select) return;

    try {
        const response = await api.get('/categorias');
        response.data.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.id_categoria;
            option.textContent = cat.nome_categoria;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Erro ao carregar categorias:', error);
        alert('Não foi possível carregar as categorias.');
    }
}

// Create Curso (POST /api/cursos) - só profissional
async function criarCurso(e) {
    e.preventDefault();
    const botao = document.getElementById('btn-criar-curso');
    const nome = document.getElementById('curso-nome').value.trim();
    const descricao = document.getElementById('curso-descricao').value.trim();
    const horas = document.getElementById('curso-tempo').value;
    const id_categoria = document.getElementById('curso-categoria').value;

    botao.disabled = true;
    botao.textContent = '⏳ SALVANDO...';

    try {
        // O token vai sozinho no cabeçalho (interceptor do api). O papel é conferido no servidor.
        await api.post('/cursos', {
            nome,
            descricao,
            tempo: horas ? `${horas} hours` : null,
            id_categoria
        });
        alert('Curso criado e enviado para revisão. Aulas e materiais serão revisados junto ao curso.');
        window.location.href = 'profissional-dashboard.html';
    } catch (error) {
        console.error('Erro ao criar curso:', error);
        if (error.response && error.response.status === 401) {
            alert('Sessão expirada. Faça login novamente.');
            window.location.href = '../login.html';
            return;
        }
        const mensagem = (error.response && error.response.data && error.response.data.mensagem)
            || 'Não foi possível criar o curso.';
        alert(mensagem);
        botao.disabled = false;
        botao.textContent = '✅ CRIAR CURSO';
    }
}

// Create Receita: publica como post (POST /api/posts), o mesmo que o createPost usa
async function criarReceita(e) {
    e.preventDefault();
    const botao = document.getElementById('btn-publicar-receita');
    const conteudo = document.getElementById('receita-descricao').value.trim();
    const titulo = document.getElementById('receita-titulo').value.trim();
    const categoria = document.getElementById('receita-categoria').value;

    if (!conteudo) {
        alert('Escreva a receita antes de publicar.');
        return;
    }
    if (!categoria) {
        alert('Selecione a categoria da receita.');
        return;
    }

    botao.disabled = true;
    botao.textContent = '⏳ PUBLICANDO...';

    try {
        await api.post('/posts', document.getElementById('post-fotos') ? window.afasaPosts.dadosCriacao(conteudo, { titulo, categoria }) : { conteudo, titulo, categoria });
        alert('Receita publicada com sucesso!');
        window.location.href = 'profissional-dashboard.html';
    } catch (error) {
        console.error('Erro ao publicar receita:', error);
        if (error.response && error.response.status === 401) {
            alert('Sessão expirada. Faça login novamente.');
            window.location.href = '../login.html';
            return;
        }
        alert('Não foi possível publicar a receita.');
        botao.disabled = false;
        botao.textContent = '📤 PUBLICAR';
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function () {
    try {
        console.log('DOM Content Loaded - Initializing...');

        // Close modals when clicking outside
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', function (e) {
                if (e.target === modal) {
                    closeModal(modal.id);
                }
            });
        });

        // Add fade-in animation to cards
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('fade-in');
                }
            });
        });

        document.querySelectorAll('.course-card, .post-card, .stat-card').forEach(el => {
            observer.observe(el);
        });

        // Set active nav item based on current page
        const currentPage = window.location.pathname.split('/').pop() || 'home.html';
        document.querySelectorAll('.nav-item').forEach(item => {
            const href = item.getAttribute('href');
            if (href && href.includes(currentPage.replace('.html', ''))) {
                item.classList.add('active');
            }
        });

        console.log('Initialization complete');
    } catch (error) {
        console.error('Error in DOMContentLoaded:', error);
    }
});

// Make functions globally available
window.togglePassword = togglePassword;
window.toggleSearch = toggleSearch;
window.searchCourses = searchCourses;
window.clearSearch = clearSearch;
window.showModal = showModal;
window.closeModal = closeModal;
window.toggleFAQ = toggleFAQ;
window.filterPosts = filterPosts;
window.toggleLike = toggleLike;
window.createPost = createPost;
window.criarCurso = criarCurso;
window.criarReceita = criarReceita;

// ✅ NOVO: Profile Selection Functions
let selectedUserProfile = 'consumer'; // Estado global do perfil selecionado

const profileDescriptions = {
    consumer: 'Acesse cursos e aprenda',
    professional: 'Compartilhe conhecimento',
    curator: 'Gerencie cursos e conteúdo'
};

function selectProfile(profile) {
    try {
        selectedUserProfile = profile;
        const seletor = document.getElementById("tipo-conta"); if (seletor) seletor.value = profile;

        // Atualizar visual dos botões
        document.querySelectorAll('.profile-option').forEach(btn => {
            btn.classList.remove('active');
        });

        const selectedButton = document.querySelector(`[data-profile="${profile}"]`);
        if (selectedButton) {
            selectedButton.classList.add('active');
        }

        // Atualizar descrição
        const descriptionElement = document.getElementById('profile-description');
        if (descriptionElement) {
            descriptionElement.textContent = profileDescriptions[profile];
        }

        console.log('Profile selected:', profile);
    } catch (error) {
        console.error('Error in selectProfile:', error);
    }
}

async function handleSignup(event) {
    event.preventDefault(); // impede o recarregamento padrão da página

    const nome = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const senha = document.getElementById('signup-password').value;
    const cpf = document.getElementById('signup-cpf').value;

    try {
        await api.post('/cadastro', { nome, email, senha, cpf });
        alert('Conta criada com sucesso! Faça login para continuar.');
        window.location.href = 'login.html';

    } catch (error) {
        const mensagem = error.response?.data?.mensagem || 'Erro ao criar conta.';
        alert(mensagem);
        console.error('Erro no cadastro:', error);
    }
}

window.handleSignup = handleSignup;


async function handleLogin(event) {
    event.preventDefault();

    const email = document.getElementById('login-email').value;
    const senha = document.getElementById('login-password').value;

    try {
        const response = await api.post('/login', { email, senha, tipoConta: document.getElementById("tipo-conta")?.value || selectedUserProfile });
        const { usuario, role, token, tema, destino } = response.data;

        localStorage.setItem('token', token);
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userProfile', role);
        localStorage.setItem('userNome', usuario.nome);
        localStorage.setItem('userIdPerfil', usuario.idPerfil);

        window.afasaTema?.login(usuario.idPerfil, tema);
        window.location.href = destino;

    } catch (error) {
        const mensagem = error.response?.data?.mensagem || 'Erro ao fazer login.';
        alert(mensagem);
        console.error('Erro no login:', error);
    }
}

async function handleLogout() {
    try {
        // Avisa o servidor para revogar a sessão no banco (se falhar, sai mesmo assim).
        try { await api.post('/logout'); } catch (e) { /* token já expirado ou servidor fora */ }

        window.encerrarSessaoLocal();
        window.location.href = '/consumidor/home.html';
    } catch (error) {
        console.error('Error in handleLogout:', error);
    }
}

// ✅ NOVO: Tab Switching Function
function switchTab(tabName, tabGroupId) {
    try {
        const tabGroup = document.querySelector(`#${tabGroupId}`);
        if (!tabGroup) return;

        // Atualizar botões de tab
        tabGroup.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active', 'active-green');
        });

        const activeTab = tabGroup.querySelector(`[data-tab="${tabName}"]`);
        if (activeTab) {
            // Adicionar classe apropriada baseada no tipo
            if (activeTab.hasAttribute('data-color') && activeTab.getAttribute('data-color') === 'green') {
                activeTab.classList.add('active-green');
            } else {
                activeTab.classList.add('active');
            }
        }

        // Mostrar/esconder conteúdo
        document.querySelectorAll(`[data-tab-content]`).forEach(content => {
            content.style.display = 'none';
        });

        const activeContent = document.querySelector(`[data-tab-content="${tabName}"]`);
        if (activeContent) {
            activeContent.style.display = 'block';
        }

        console.log('Tab switched to:', tabName);
    } catch (error) {
        console.error('Error in switchTab:', error);
    }
}

// ✅ NOVO: Curator Actions
async function approveContent(contentId, tipo) {
    if (!['posts', 'cursos'].includes(tipo)) return alert('Aguarde o carregamento dos conteúdos reais.');
    if (!confirm('Registrar aprovação deste conteúdo?')) return;
    try { await api.post(`/curadoria/${tipo}/${contentId}/aprovar`); alert('Avaliação registrada.'); await carregarCuradoria(); }
    catch (error) { alert(mensagemErroApi(error, 'Não foi possível aprovar.')); }
}

async function rejectContent(contentId, tipo) {
    if (!['posts', 'cursos'].includes(tipo)) return alert('Aguarde o carregamento dos conteúdos reais.');
    const motivo = prompt('Digite o motivo da rejeição:');
    if (!motivo?.trim()) return;
    try { await api.post(`/curadoria/${tipo}/${contentId}/rejeitar`, { motivo }); alert('Avaliação registrada.'); await carregarCuradoria(); }
    catch (error) { alert(mensagemErroApi(error, 'Não foi possível rejeitar.')); }
}

// Tornar funções globais
window.selectProfile = selectProfile;
window.handleLogin = handleLogin;
window.handleLogout = handleLogout;
window.switchTab = switchTab;
window.approveContent = approveContent;
window.rejectContent = rejectContent;

// [Reorganização de pastas] Nenhuma lógica foi alterada aqui. As únicas mudanças neste
// arquivo foram os 3 caminhos de redirecionamento de login (curador-dashboard.html,
// profissional-dashboard.html e home.html), atualizados para refletir as novas pastas
// curador/, profissional/ e consumidor/ criadas na reorganização de estrutura.
console.log('Script.js loaded successfully');

// ====================================================
// ETAPA 3 - Integração com API via Axios (GET /api/posts)
// ====================================================

// 1) Instância do Axios já configurada com o endereço base da API.
// Monolito: frontend e API são servidos pelo mesmo Express, inclusive em produção.
const API_BASE_URL = '/api';

const api = criarClienteHttp(API_BASE_URL);

// 2) Busca os posts no backend e desenha os cards na tela.
async function carregarPosts(itens) {
    const container = document.getElementById('posts-container');
    if (!container) return;

    container.textContent = 'Carregando posts...';

    try {
        const posts = itens || (await api.get('/posts')).data;
        const idPerfil = Number(localStorage.getItem('userIdPerfil'));
        const autenticado = Boolean(localStorage.getItem('token'));
        container.replaceChildren();

        if (posts.length === 0) {
            container.textContent = 'Nenhum post publicado ainda.';
            return;
        }

        posts.forEach(post => {
            const card = document.createElement('div');
            card.className = 'post-card';
            card.dataset.idPost = post.id_post;
            card.id = 'post-' + post.id_post;
            card.dataset.category = post.categoria || '';
            card.innerHTML = `
                <div class="post-header">
                    <div class="user-avatar"></div>
                    <div class="user-info">
                        <div class="user-name"></div>
                        <div class="post-time"></div>
                    </div>
                </div>
                <div class="post-description"></div>
                <form class="post-controles hidden">
                    <fieldset class="post-campos">
                        <div class="post-actions">
                            <button type="button" class="action-btn" data-acao="editar">Editar</button>
                            <button type="button" class="action-btn" data-acao="excluir">Excluir</button>
                        </div>
                        <div class="post-editor hidden">
                            <label>Conteúdo do post
                                <textarea rows="5" required></textarea>
                            </label>
                            <div class="post-actions">
                                <button type="submit" class="action-btn">Salvar</button>
                                <button type="button" class="action-btn" data-acao="cancelar">Cancelar</button>
                            </div>
                        </div>
                    </fieldset>
                </form>
            `;

            const autor = post.autor || 'Usuário';
            card.querySelector('.user-avatar').textContent = autor.charAt(0).toUpperCase();
            card.querySelector('.user-name').textContent = autor;
            card.querySelector('.post-time').textContent =
                formatarData(post.data);

            const descricao = card.querySelector('.post-description');
            descricao.textContent = post.conteudo;
            window.afasaPosts?.desenharFotos(card, post);
            instalarInteracoesPost(card, post.id_post);
            container.appendChild(card);

            const formulario = card.querySelector('form');
            if (!autenticado || idPerfil !== Number(post.id_perfil)) {
                formulario.remove();
                return;
            }
            formulario.classList.remove('hidden');

            const campos = formulario.querySelector('fieldset');
            const acoes = formulario.querySelector('.post-actions');
            const editor = formulario.querySelector('.post-editor');
            const texto = formulario.querySelector('textarea');

            function mostrarEdicao(ativa) {
                editor.classList.toggle('hidden', !ativa);
                acoes.classList.toggle('hidden', ativa);
                descricao.classList.toggle('hidden', ativa);
            }

            formulario.querySelector('[data-acao="editar"]').addEventListener('click', async () => {
                campos.disabled = true;
                try {
                    const resposta = await api.get('/posts/' + post.id_post);
                    texto.value = resposta.data.conteudo;
                    window.afasaPosts?.prepararEdicao(editor, resposta.data);
                    mostrarEdicao(true);
                } catch (erro) {
                    if (!tratarSessaoExpirada(erro)) {
                        alert(mensagemErroApi(erro, 'Não foi possível abrir o post.'));
                    }
                } finally {
                    campos.disabled = false;
                }
                if (!editor.classList.contains('hidden')) texto.focus();
            });

            formulario.querySelector('[data-acao="cancelar"]').addEventListener('click', () => {
                mostrarEdicao(false);
                formulario.querySelector('[data-acao="editar"]').focus();
            });

            formulario.addEventListener('submit', async evento => {
                evento.preventDefault();
                if (campos.disabled) return;
                const conteudo = texto.value.trim();
                if (!conteudo) {
                    alert('Escreva o conteúdo do post.');
                    texto.focus();
                    return;
                }

                campos.disabled = true;
                try {
                    await api.put('/posts/' + post.id_post, window.afasaPosts ? window.afasaPosts.dadosEdicao(editor, conteudo) : { conteudo });
                    if (window.afasaBuscaAtualizar) await window.afasaBuscaAtualizar(); else await carregarPosts();
                } catch (erro) {
                    if (!tratarSessaoExpirada(erro)) {
                        alert(mensagemErroApi(erro, 'Não foi possível editar o post.'));
                    }
                } finally {
                    campos.disabled = false;
                }
            });

            formulario.querySelector('[data-acao="excluir"]').addEventListener('click', async () => {
                if (!confirm('Excluir este post? Esta ação é definitiva.')) return;
                campos.disabled = true;
                try {
                    await api.delete('/posts/' + post.id_post);
                    if (window.afasaBuscaAtualizar) await window.afasaBuscaAtualizar(); else await carregarPosts();
                } catch (erro) {
                    if (!tratarSessaoExpirada(erro)) {
                        alert(mensagemErroApi(erro, 'Não foi possível excluir o post.'));
                    }
                } finally {
                    campos.disabled = false;
                }
            });
        });
        await window.afasaPosts?.posicionarDestino();
    } catch (erro) {
        console.error('Erro ao carregar posts:', erro);
        container.textContent = 'Não foi possível carregar os posts. Recarregue a página para tentar novamente.';
    }
}

// ==============================================================================
// ETAPA 4: RENDERIZAÇÃO DINÂMICA DE CURSOS E INICIALIZAÇÃO DA PÁGINA
// ==============================================================================

/**
 * Busca a lista de cursos cadastrados no backend (/api/cursos)
 * e gera dinamicamente os cards no container HTML (#cursos-container).
 */

function formatarDuracao(intervalo) {
    if (!intervalo) return 'N/A';
    if (typeof intervalo === 'string') return intervalo;
    const horas = intervalo.hours || 0;
    const minutos = intervalo.minutes || 0;
    return minutos > 0 ? `${horas}h ${minutos}min` : `${horas}h`;
}

async function carregarCursos() {
    const containers = document.querySelectorAll('.cursos-dinamicos');
    if (containers.length === 0) return;
    if (document.getElementById('catalogo-cursos') && new URLSearchParams(location.search).has('id')) return;

    try {
        const response = await api.get('/cursos');
        const cursos = response.data;
        const totalCursos = document.querySelector('.stats-grid .stat-card:nth-child(2) .stat-number');
        if (totalCursos) totalCursos.textContent = cursos.length;

        containers.forEach(container => {
            container.innerHTML = '';
            if (cursos.length === 0) {
                container.innerHTML = '<p>Nenhum curso encontrado ainda.</p>';
                return;
            }
            cursos.forEach(curso => {
                const card = document.createElement('a');
                card.href = `/consumidor/course.html?id=${encodeURIComponent(curso.id_curso)}`;
                card.className = 'course-card';
                card.innerHTML = `
                    <div class="course-info">
                        <div class="course-title">${escaparHTML(curso.nome)}</div>
                        <div class="course-meta">
                            <span>📚 ${escaparHTML(curso.categoria)}</span>
                            <span>⏱️ ${escaparHTML(formatarDuracao(curso.tempo))}</span>
                        </div>
                    </div>
                `;
                container.appendChild(card);
            });
        });

    } catch (error) {
        console.error('Erro ao carregar cursos:', error);
        containers.forEach(c => { c.textContent = 'Não foi possível carregar os cursos. Recarregue para tentar novamente.'; });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('form-busca')) { carregarPosts(); carregarCursos(); }
    carregarCategorias();
});


async function carregarAulas() {
    if (document.body.dataset.tela === 'conteudo' || document.getElementById('detalhe-nome')) return;
    const container = document.getElementById('aulas-container');
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const idCurso = params.get('id');
    if (!idCurso) return;

    try {
        const response = await api.get(`/cursos/${idCurso}/aulas`);
        const aulas = response.data;

        container.innerHTML = '';
        aulas.forEach((aula, index) => {
            const card = document.createElement('div');
            card.className = 'course-card';
            card.dataset.idAula = aula.id_aula; // MEU ESPAÇO: identifica a aula para favoritar.
            card.innerHTML = `
                <div class="course-info">
                    <div class="course-title">${index + 1}. ${escaparHTML(aula.nome)}</div>
                    <div class="course-meta"><span>⏱️ ${escaparHTML(formatarDuracao(aula.duracao))}</span></div>
                </div>
            `;
            container.appendChild(card);
        });
    } catch (error) {
        console.error('Erro ao carregar aulas:', error);
    }
}

document.addEventListener('DOMContentLoaded', carregarAulas);


async function carregarPlantas() {
    const container = document.getElementById('plantas-container');
    if (!container) return;

    try {
        const response = await api.get('/plantas');
        const plantas = response.data;

        container.innerHTML = '';
        plantas.forEach(planta => {
            const card = document.createElement('div');
            card.className = 'stat-card';
            card.style.cssText = 'text-align:left; padding:20px; cursor:pointer;';
            card.innerHTML = `
                <div style="font-weight:600; font-size:18px;">${escaparHTML(planta.nome)}</div>
                <div class="stat-label">${escaparHTML(planta.categoria ?? '')}</div>
                <div>${escaparHTML(planta.descricao ?? '')}</div>
            `;
            card.addEventListener('click', () => abrirPlantaReal(planta.id_planta));
            container.appendChild(card);
        });
    } catch (error) {
        console.error('Erro ao carregar plantas:', error);
    }
}

document.addEventListener('DOMContentLoaded', carregarPlantas);


// ------------------------------------------------------------------------------
// ATUALIZAÇÃO DO PERFIL COM DADOS DO USUÁRIO LOGADO
// ------------------------------------------------------------------------------
function carregarDadosPerfil() {
    const nomeUsuario = localStorage.getItem('userNome');

    const elNome = document.getElementById('user-profile-name');
    const elAvatar = document.getElementById('user-profile-avatar');

    if (nomeUsuario) {
        if (elNome) {
            elNome.innerText = nomeUsuario;
        }
        if (elAvatar) {
            // Pega a primeira letra do nome e coloca em maiúscula para o avatar
            elAvatar.innerText = nomeUsuario.charAt(0).toUpperCase();
        }
    }
}

document.addEventListener('DOMContentLoaded', carregarDadosPerfil);

// Mostra o atalho "Voltar ao Painel" no perfil, só para quem logou como profissional


document.addEventListener('DOMContentLoaded', () => {
    const nomeUsuario = localStorage.getItem('userNome');
    const elementoNome = document.getElementById('user-name-display');

    if (nomeUsuario && elementoNome) {
        elementoNome.innerText = nomeUsuario;
    }
});
// === Lógica do Modal de Recuperação de Senha ===

function openForgotModal() {
    const modal = document.getElementById('forgot-modal');
    if (modal) modal.classList.add('active');
}

function closeForgotModal() {
    const modal = document.getElementById('forgot-modal');
    if (modal) modal.classList.remove('active');
}

function closeForgotModalOnOverlay(event) {
    if (event.target.classList.contains('modal-overlay')) {
        closeForgotModal();
    }
}

async function handleForgotPassword(event) {
    event.preventDefault();
    const email = document.getElementById('forgot-email').value;

    try {
        const resposta = await api.post('/auth/forgot-password', { email });
        alert(resposta.data.mensagem);
        document.getElementById('forgot-password-form').reset();
        closeForgotModal();
    } catch (error) {
        console.error("Erro ao solicitar redefinição:", error);
        alert(error.response?.data?.mensagem || "Ocorreu um erro ao enviar a solicitação. Tente novamente.");
    }
}


// ====================================================
// MATERIAIS DE ESTUDO (vídeo, PDF e link externo)
// ====================================================

const ROTULOS_MATERIAL = {
    video: { icone: '🎬', texto: 'Vídeo' },
    pdf: { icone: '📄', texto: 'PDF' },
    link: { icone: '🔗', texto: 'Link externo' }
};

let idMaterialEmEdicao = null;

// Atualiza os campos de acordo com o tipo escolhido
function atualizarCamposMaterial() {
    const tipo = document.getElementById('mat-tipo');
    const campoUrl = document.getElementById('mat-url');
    const campoArquivo = document.getElementById('mat-arquivo');
    const containerArquivo = document.getElementById('mat-arquivo-container');
    const ajudaUrl = document.getElementById('mat-url-ajuda');
    const ajudaArquivo = document.getElementById('mat-arquivo-ajuda');

    if (!tipo || !campoUrl || !campoArquivo || !containerArquivo) return;

    if (tipo.value === 'link') {
        containerArquivo.style.display = 'none';
        campoArquivo.value = '';
        campoArquivo.required = false;

        campoUrl.required = true;
        campoUrl.placeholder = 'https://...';
        ajudaUrl.textContent = 'Informe a URL do conteúdo externo.';

    } else if (tipo.value === 'pdf') {
        containerArquivo.style.display = 'block';
        campoArquivo.accept = '.pdf,application/pdf';
        campoArquivo.required = false;

        campoUrl.required = false;
        campoUrl.placeholder = 'https://.../arquivo.pdf';
        ajudaUrl.textContent = 'Informe uma URL de PDF ou envie um arquivo PDF.';
        ajudaArquivo.textContent = 'Arquivo PDF. Tamanho máximo: 50 MB.';

    } else {
        containerArquivo.style.display = 'block';
        campoArquivo.accept = '.mp4,.webm,.ogg,video/mp4,video/webm,video/ogg';
        campoArquivo.required = false;

        campoUrl.required = false;
        campoUrl.placeholder = 'https://youtube.com/...';
        ajudaUrl.textContent = 'Informe uma URL do YouTube, Vimeo ou de um vídeo.';
        ajudaArquivo.textContent = 'Vídeo MP4, WebM ou OGG. Tamanho máximo: 50 MB.';
    }
}

// Transforma links do YouTube/Vimeo em endereços de incorporação
function urlEmbedVideo(url) {
    let endereco;

    try {
        endereco = new URL(url);
    } catch {
        return null;
    }

    const host = endereco.hostname.toLowerCase().replace(/^(www|m)\./, '');
    let id = null;

    if (host === 'youtu.be') {
        id = endereco.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com') {
        const partes = endereco.pathname.split('/').filter(Boolean);

        if (endereco.pathname === '/watch') {
            id = endereco.searchParams.get('v');
        } else if (['embed', 'shorts', 'live'].includes(partes[0])) {
            id = partes[1];
        }

        if (id && /^[\w-]{6,20}$/.test(id)) {
            return `https://www.youtube-nocookie.com/embed/${id}`;
        }

        return null;
    } else if (host === 'vimeo.com' || host === 'player.vimeo.com') {
        id = endereco.pathname.split('/').filter(Boolean).pop();

        return /^\d+$/.test(id || '')
            ? `https://player.vimeo.com/video/${id}`
            : null;
    }

    return id && /^[\w-]{6,20}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}`
        : null;
}

function ehUrlWeb(url) {
    return typeof url === 'string' && /^https?:\/\//i.test(url);
}

// Monta o card de um material
function criarCardMaterial(material) {
    const rotulo = ROTULOS_MATERIAL[material.tipo] || ROTULOS_MATERIAL.link;

    const card = document.createElement('div');
    card.className = 'course-card';
    card.style.cssText = 'display:block; padding:16px;';

    const titulo = document.createElement('div');
    titulo.className = 'course-title';
    titulo.textContent = `${rotulo.icone} ${material.titulo}`;
    card.appendChild(titulo);

    const meta = document.createElement('div');
    meta.className = 'course-meta';

    const tag = document.createElement('span');
    tag.textContent = material.aula_nome
        ? `${rotulo.texto} • Aula: ${material.aula_nome}`
        : `${rotulo.texto} • Curso todo`;

    meta.appendChild(tag);
    card.appendChild(meta);

    if (material.arquivo_url) {
        const abrir = document.createElement('button'); abrir.type = 'button'; abrir.className = 'btn btn-primary';
        abrir.textContent = material.tipo === 'video' ? 'Assistir ao vídeo' : 'Abrir PDF';
        abrir.addEventListener('click', async () => {
            if (!window.exigirLogin()) return;
            const tokenAtual = localStorage.getItem('token');
            const aba = material.tipo === 'pdf' ? window.open('about:blank', '_blank') : null;
            if (aba) aba.opener = null;
            abrir.disabled = true;
            try {
                const resposta = await api.get(material.arquivo_url.replace(/^\/api/, ''), { responseType: 'blob' });
                if (localStorage.getItem('token') !== tokenAtual) { aba?.close(); return; }
                const url = URL.createObjectURL(resposta.data);
                window.addEventListener('pagehide', () => URL.revokeObjectURL(url), { once: true });
                if (material.tipo === 'video') {
                    const video = document.createElement('video'); video.controls = true; video.src = url; video.style.width = '100%'; card.append(video); abrir.hidden = true;
                } else if (aba) { aba.location.href = url; }
                else { const link = document.createElement('a'); link.href = url; link.target = '_blank'; link.textContent = 'Abrir PDF carregado'; card.append(link); }
            } catch (e) { aba?.close(); alert(mensagemErroApi(e, 'Não foi possível abrir o arquivo.')); }
            finally { abrir.disabled = false; }
        });
        card.append(abrir); return card;
    }
    // Prioriza o arquivo enviado; caso contrário, utiliza a URL cadastrada.
    let enderecoMaterial = material.url || '';

    if (material.arquivo_url) {
        try {
            const baseApi = new URL(API_BASE_URL, window.location.href);
            enderecoMaterial = new URL(
                material.arquivo_url,
                baseApi.origin
            ).href;
        } catch (erro) {
            console.error('Erro ao montar endereço do arquivo:', erro);
            return card;
        }
    }

    if (!ehUrlWeb(enderecoMaterial)) return card;

    if (material.tipo === 'video') {
        const embed = material.arquivo_url
            ? null
            : urlEmbedVideo(enderecoMaterial);

        if (embed) {
            const quadro = document.createElement('iframe');
            quadro.src = embed;
            quadro.title = material.titulo;
            quadro.allowFullscreen = true;
            quadro.setAttribute('loading', 'lazy');
            quadro.setAttribute(
                'allow',
                'accelerometer; encrypted-media; picture-in-picture; fullscreen'
            );
            quadro.style.cssText =
                'width:100%; aspect-ratio:16/9; border:0; border-radius:8px; margin-top:12px; background:#000;';

            card.appendChild(quadro);
            return card;
        }

        if (material.arquivo_url || /\.(mp4|webm|ogg)$/i.test(new URL(enderecoMaterial).pathname)) {
            const video = document.createElement('video');
            video.src = enderecoMaterial;
            video.controls = true;
            video.preload = 'metadata';
            video.style.cssText =
                'width:100%; aspect-ratio:16/9; border-radius:8px; margin-top:12px; background:#000;';

            card.appendChild(video);
            return card;
        }
    }

    const botao = document.createElement('a');
    botao.href = enderecoMaterial;
    botao.target = '_blank';
    botao.rel = 'noopener noreferrer';
    botao.className = 'btn btn-primary';
    botao.style.cssText =
        'display:inline-block; margin-top:12px; text-decoration:none; text-align:center;';

    botao.textContent = material.tipo === 'pdf'
        ? '📄 Abrir PDF'
        : material.tipo === 'video'
            ? '🎬 Assistir'
            : '🔗 Acessar conteúdo';

    card.appendChild(botao);

    return card;
}

// Tela do curso: lista os materiais para o aluno
async function carregarMateriais() {
    const container = document.getElementById('materiais-container');
    if (!container || document.getElementById('detalhe-nome')) return;

    const idCurso = new URLSearchParams(window.location.search).get('id');
    if (!idCurso) return;

    try {
        const response = await api.get(`/cursos/${idCurso}/materiais`);

        container.innerHTML = '';

        if (response.data.length === 0) {
            const vazio = document.createElement('p');
            vazio.style.color = 'var(--gray-light)';
            vazio.textContent = 'Este curso ainda não tem materiais de estudo.';
            container.appendChild(vazio);
            return;
        }

        response.data.forEach(material => {
            container.appendChild(criarCardMaterial(material));
        });

    } catch (error) {
        console.error('Erro ao carregar materiais:', error);
        container.textContent = 'Não foi possível carregar os materiais.';
    }
}

document.addEventListener('DOMContentLoaded', carregarMateriais);

// ====================================================
// GERENCIAR MATERIAIS - PROFISSIONAL
// ====================================================

function mensagemErroApi(error, padrao) {
    return (
        error.response?.data?.mensagem ||
        padrao
    );
}

function tratarSessaoExpirada(error) {
    if (error.response?.status === 401) {
        window.encerrarSessaoLocal();
        window.exigirLogin();
        return true;
    }

    return false;
}

// Carrega os cursos do profissional
async function iniciarGerenciarMateriais() {
    const selectCurso = document.getElementById('mat-curso');
    if (!selectCurso) return;

    try {
        const response = await api.get('/meus-cursos');

        response.data.forEach(curso => {
            const option = document.createElement('option');
            option.value = curso.id_curso;
            option.textContent = curso.nome;
            selectCurso.appendChild(option);
        });

        if (response.data.length === 0) {
            document.getElementById('mat-aviso').textContent =
                'Você ainda não criou nenhum curso. Crie um curso primeiro.';
        }

        const idUrl = new URLSearchParams(window.location.search).get('id');

        if (idUrl && response.data.some(c => String(c.id_curso) === idUrl)) {
            selectCurso.value = idUrl;
            await aoMudarCursoMaterial();
            const materialId = new URLSearchParams(location.search).get('material');
            if (materialId) { const { data: m } = await api.get(`/revisao/materiais/${materialId}`); if (String(m.id_curso) !== idUrl) throw new Error('Material não pertence ao curso.'); iniciarEdicaoMaterial(m); }
        }

        atualizarCamposMaterial();

    } catch (error) {
        if (tratarSessaoExpirada(error)) return;

        console.error('Erro ao carregar seus cursos:', error);

        document.getElementById('mat-aviso').textContent =
            mensagemErroApi(error, 'Não foi possível carregar seus cursos.');
    }
}

// Carrega as aulas e os materiais do curso selecionado
async function aoMudarCursoMaterial() {
    document.getElementById('form-material').hidden = true;
    const idCurso = document.getElementById('mat-curso').value;
    const selectAula = document.getElementById('mat-aula');

    selectAula.innerHTML = '<option value="">Curso todo</option>';

    cancelarEdicaoMaterial();

    if (!idCurso) {
        document.getElementById('mat-lista').innerHTML = '';
        return;
    }

    try {
        const { data: curso } = await api.get(`/revisao/cursos/${idCurso}`);
        if (!curso.pode_gerenciar) { document.getElementById('mat-aviso').textContent = 'Somente a autoria pode adicionar ou editar materiais.'; return; }
        document.getElementById('form-material').hidden = false;
        const aulas = await api.get(`/revisao/cursos/${idCurso}/aulas`);

        aulas.data.forEach(aula => {
            const option = document.createElement('option');
            option.value = aula.id_aula;
            option.textContent = aula.nome;
            selectAula.appendChild(option);
        });

    } catch (error) {
        console.error('Erro ao carregar aulas:', error);
    }

    await listarMateriaisGerenciar();
}

// Lista os materiais cadastrados
async function listarMateriaisGerenciar() {
    const idCurso = document.getElementById('mat-curso').value;
    const lista = document.getElementById('mat-lista');

    lista.innerHTML = '';

    if (!idCurso) return;

    try {
        const response = await api.get(`/revisao/cursos/${idCurso}/materiais`);

        if (response.data.length === 0) {
            const vazio = document.createElement('p');
            vazio.style.color = 'var(--gray-light)';
            vazio.textContent = 'Nenhum material cadastrado neste curso.';
            lista.appendChild(vazio);
            return;
        }

        response.data.forEach(material => {
            const bloco = document.createElement('div');
            bloco.appendChild(criarCardMaterial(material));

            const acoes = document.createElement('div');
            acoes.style.cssText = 'display:flex; gap:8px; margin:8px 0 16px;';

            const editar = document.createElement('button');
            editar.type = 'button';
            editar.className = 'btn';
            editar.textContent = '✏️ Editar';
            editar.onclick = () => iniciarEdicaoMaterial(material);

            const excluir = document.createElement('button');
            excluir.type = 'button';
            excluir.className = 'btn';
            excluir.textContent = '🗑️ Excluir';
            excluir.onclick = () => excluirMaterial(material.id_material);

            acoes.appendChild(editar);
            acoes.appendChild(excluir);

            bloco.appendChild(acoes);
            lista.appendChild(bloco);
        });

    } catch (error) {
        console.error('Erro ao listar materiais:', error);
        lista.textContent = 'Não foi possível carregar os materiais.';
    }
}

// Prepara o formulário para edição
function iniciarEdicaoMaterial(material) {
    idMaterialEmEdicao = material.id_material;

    document.getElementById('mat-titulo').value = material.titulo;
    document.getElementById('mat-tipo').value = material.tipo;
    document.getElementById('mat-url').value = material.url || '';
    document.getElementById('mat-aula').value = material.id_aula || '';

    // O navegador não permite preencher automaticamente um input file.
    document.getElementById('mat-arquivo').value = '';

    atualizarCamposMaterial();

    if (material.arquivo_url) {
        document.getElementById('mat-arquivo-ajuda').textContent =
            'Já existe um arquivo cadastrado. Selecione outro para substituí-lo ou deixe vazio para manter o atual.';
    }

    document.getElementById('btn-salvar-material').textContent =
        '💾 SALVAR ALTERAÇÕES';

    document.getElementById('btn-cancelar-edicao').style.display = 'block';

    document.getElementById('mat-titulo').focus();
}

// Cancela a edição e limpa o formulário

// Cancela a edição e limpa o formulário sem perder o curso selecionado
function cancelarEdicaoMaterial() {
    idMaterialEmEdicao = null;

    const form = document.getElementById('form-material');
    const selectCurso = document.getElementById('mat-curso');

    if (!form) return;

    // Guarda o curso atualmente selecionado
    const cursoSelecionado = selectCurso ? selectCurso.value : '';

    // Limpa os campos do formulário
    form.reset();

    // Restaura o curso selecionado
    if (selectCurso) {
        selectCurso.value = cursoSelecionado;
    }

    document.getElementById('btn-salvar-material').textContent =
        '✅ ADICIONAR MATERIAL';

    document.getElementById('btn-cancelar-edicao').style.display = 'none';

    atualizarCamposMaterial();
}


// Cadastra ou atualiza um material
async function salvarMaterial(e) {
    e.preventDefault();

    const idCurso = document.getElementById('mat-curso').value;

    if (!idCurso) {
        alert('Escolha um curso.');
        return;
    }

    const botao = document.getElementById('btn-salvar-material');
    const tipo = document.getElementById('mat-tipo').value;
    const titulo = document.getElementById('mat-titulo').value.trim();
    const url = document.getElementById('mat-url').value.trim();
    const arquivo = document.getElementById('mat-arquivo').files[0] || null;
    const idAula = document.getElementById('mat-aula').value;

    if (!titulo) {
        alert('Informe o título do material.');
        return;
    }

    if (arquivo && url) {
        // Ao selecionar arquivo, ele será utilizado no lugar da URL.
        // A URL não será enviada junto.
    }

    if (tipo === 'link' && (!url || arquivo)) {
        alert('Materiais do tipo link devem utilizar somente uma URL.');
        return;
    }

    if (tipo !== 'link' && !url && !arquivo && !idMaterialEmEdicao) {
        alert('Informe uma URL ou selecione um arquivo.');
        return;
    }

    if (arquivo && arquivo.size > 50 * 1024 * 1024) {
        alert('O arquivo ultrapassa o limite de 50 MB.');
        return;
    }

    if (arquivo) {
        const tiposPermitidos = {
            pdf: ['application/pdf'],
            video: ['video/mp4', 'video/webm', 'video/ogg']
        };

        if (!tiposPermitidos[tipo]?.includes(arquivo.type)) {
            alert('O formato do arquivo não corresponde ao tipo de material escolhido.');
            return;
        }
    }

    // FormData é necessário para enviar arquivos ao Multer.
    const dados = new FormData();

    dados.append('titulo', titulo);
    dados.append('tipo', tipo);
    dados.append('id_aula', idAula);

    // Quando existe arquivo, envia somente o arquivo, sem a URL.
    if (arquivo) {
        dados.append('arquivo', arquivo);
    } else if (url) {
        dados.append('url', url);
    }

    botao.disabled = true;
    botao.textContent = '⏳ SALVANDO...';

    try {
        if (idMaterialEmEdicao) {
            await api.put(`/materiais/${idMaterialEmEdicao}`, dados);
        } else {
            await api.post(`/cursos/${idCurso}/materiais`, dados);
        }

        cancelarEdicaoMaterial();
        await listarMateriaisGerenciar();

        alert('Material salvo com sucesso!');

    } catch (error) {
        if (tratarSessaoExpirada(error)) return;

        console.error('Erro ao salvar material:', error);

        alert(
            mensagemErroApi(error, 'Não foi possível salvar o material.')
        );

    } finally {
        botao.disabled = false;

        botao.textContent = idMaterialEmEdicao
            ? '💾 SALVAR ALTERAÇÕES'
            : '✅ ADICIONAR MATERIAL';
    }
}

// Exclui um material
async function excluirMaterial(idMaterial) {
    if (!confirm('Excluir este material?')) return;

    try {
        await api.delete(`/materiais/${idMaterial}`);

        if (idMaterialEmEdicao === idMaterial) {
            cancelarEdicaoMaterial();
        }

        await listarMateriaisGerenciar();

    } catch (error) {
        if (tratarSessaoExpirada(error)) return;

        console.error('Erro ao excluir material:', error);

        alert(
            mensagemErroApi(error, 'Não foi possível excluir o material.')
        );
    }
}

// Disponibiliza as funções para o HTML
window.atualizarCamposMaterial = atualizarCamposMaterial;
window.aoMudarCursoMaterial = aoMudarCursoMaterial;
window.salvarMaterial = salvarMaterial;
window.cancelarEdicaoMaterial = cancelarEdicaoMaterial;

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    atualizarCamposMaterial();
    iniciarGerenciarMateriais();
});

// Integrações das telas existentes. Nenhum estilo CSS foi alterado.
function escaparHTML(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function formatarData(valor) { return valor ? String(valor).slice(0, 10).split('-').reverse().join('/') : '—'; }
async function abrirPlantaReal(id) {
    try {
        const { data } = await api.get(`/plantas/${id}`);
        document.getElementById('plant-name').textContent = data.nome;
        const detalhe = document.getElementById('plant-details');
        detalhe.replaceChildren();
        const categoria = document.createElement('div'); categoria.className = 'stat-label'; categoria.textContent = data.categoria || 'Categoria não informada';
        const descricao = document.createElement('p'); descricao.textContent = data.descricao || 'Descrição não informada.';
        detalhe.append(categoria, descricao); showModal('plant-modal');
    } catch (error) { alert(mensagemErroApi(error, 'Não foi possível consultar a planta.')); }
}
async function carregarDetalheCurso() {
    const titulo = document.getElementById('detalhe-nome'); if (!titulo) return;
    const params = new URLSearchParams(location.search), id = params.get('id');
    const catalogo = document.getElementById('catalogo-cursos'), detalhe = document.getElementById('curso-detalhe');
    catalogo.hidden = params.has('id'); detalhe.hidden = !params.has('id');
    if (!params.has('id')) return;
    const descricao = document.getElementById('detalhe-descricao'), botao = document.getElementById('iniciar-curso');
    const player = document.getElementById('reproduzir-curso');
    botao.disabled = true; player.disabled = true;
    titulo.textContent = 'Carregando curso…'; descricao.textContent = '';
    if (!id || !/^\d+$/.test(id)) { titulo.textContent = 'Curso não encontrado'; descricao.textContent = 'Informe um ID de curso válido ou consulte o catálogo.'; return; }
    try {
        const { data: curso } = await api.get(`/cursos/${id}`);
        titulo.textContent = curso.nome; descricao.textContent = curso.descricao || 'Descrição não informada.';
        document.getElementById('detalhe-categoria').textContent = curso.categoria || '—';
        document.getElementById('detalhe-tempo').textContent = '⏱️ ' + formatarDuracao(curso.tempo);
        document.getElementById('detalhe-autor').textContent = curso.autor || 'Autor não informado';
        document.getElementById('detalhe-avatar').textContent = curso.autor?.charAt(0).toUpperCase() || '—';
        document.getElementById('detalhe-alunos').textContent = curso.total_inscritos ?? '—';
        const aviso = document.getElementById('curso-acesso-aviso');
        aviso.textContent = ['Pendente', 'Rejeitado'].includes(curso.status_publicacao) ? 'Publicação: ' + curso.status_publicacao + '. Esta prévia está disponível apenas à autoria e à curadoria.' : 'Conheça o curso. Entre na sua conta para assistir às aulas e abrir os materiais.';
        const iniciar = async () => {
            if (!window.exigirLogin()) return;
            botao.disabled = true;
            try {
                const papeis = (await api.get('/perfil/papeis')).data;
                const previa = Number(localStorage.getItem('userIdPerfil')) === curso.id_perfil || papeis.curador;
                if (!previa) await api.post(`/cursos/${id}/inscricao`);
                location.href = `/consumidor/consumidor_conteudo.html?id=${encodeURIComponent(id)}`;
            } catch (error) { alert(mensagemErroApi(error, 'Não foi possível iniciar o curso.')); botao.disabled = false; }
        };
        botao.disabled = false; player.disabled = false; document.getElementById('curso-materiais').disabled = false;
        botao.addEventListener('click', iniciar); player.addEventListener('click', iniciar);
        document.getElementById('curso-materiais').addEventListener('click', () => { if (window.exigirLogin()) location.href = `/consumidor/consumidor_curso.html?id=${encodeURIComponent(id)}`; });
        if (localStorage.getItem('token')) api.post(`/cursos/${id}/visualizacoes`).catch(() => { });
    } catch (error) { titulo.textContent = 'Curso não encontrado'; descricao.textContent = mensagemErroApi(error, 'Não foi possível consultar o curso.'); }
}
function instalarInteracoesPost(card, id) {
    const acoes = document.createElement('div'); acoes.className = 'post-actions';
    const curtir = document.createElement('button'); curtir.className = 'action-btn'; curtir.textContent = 'Curtir'; curtir.setAttribute('aria-pressed', 'false');
    const comentar = document.createElement('button'); comentar.className = 'action-btn'; comentar.textContent = 'Comentar'; comentar.dataset.acao = 'comentar';
    const ver = document.createElement('button'); ver.className = 'action-btn'; ver.textContent = 'Ver comentários'; ver.dataset.acao = 'ver-comentarios';
    const comentarios = document.createElement('div'); comentarios.hidden = true; comentarios.className = 'comentarios-lista';
    async function listarComentarios() {
        const { data } = await api.get(`/posts/${id}/comentarios`); comentarios.replaceChildren(); comentarios.hidden = false;
        if (!data.length) comentarios.textContent = 'Nenhum comentário.';
        data.forEach(c => {
            const linha = document.createElement('div'); linha.dataset.idComentario = c.id_comentario;
            linha.id = 'comentario-' + c.id_comentario; const p = document.createElement('p'); p.textContent = c.autor + ': ' + c.conteudo; linha.append(p);
            if (c.pode_excluir) { const excluir = document.createElement('button'); excluir.type = 'button'; excluir.className = 'action-btn'; excluir.textContent = 'Excluir comentário'; excluir.dataset.acao = 'excluir-comentario'; excluir.onclick = async () => { if (!confirm('Excluir este comentário?')) return; excluir.disabled = true; try { await api.delete(`/posts/${id}/comentarios/${c.id_comentario}`); await listarComentarios(); } catch (e) { alert(mensagemErroApi(e, 'Não foi possível excluir o comentário.')); excluir.disabled = false; } }; linha.append(excluir); }
            comentarios.append(linha);
        });
    }
    ver.onclick = async () => { try { await listarComentarios(); } catch (e) { alert(mensagemErroApi(e, 'Não foi possível carregar os comentários.')); } };
    async function sincronizarCurtida() {
        if (!localStorage.getItem('token')) return;
        const [{ data: minha }, { data: total }] = await Promise.all([api.get(`/posts/${id}/minha-curtida`), api.get(`/posts/${id}/curtidas`)]);
        curtir.classList.toggle('liked', minha.curtido); curtir.setAttribute('aria-pressed', String(minha.curtido)); curtir.textContent = minha.curtido ? `Curtido (${total.total})` : `Curtir (${total.total})`;
    }
    sincronizarCurtida().catch(() => { });
    curtir.onclick = async () => {
        if (!window.exigirLogin()) return;
        curtir.disabled = true;
        try { if (curtir.getAttribute('aria-pressed') === 'true') await api.delete(`/posts/${id}/curtidas`); else await api.post(`/posts/${id}/curtidas`); await sincronizarCurtida(); } catch (e) { alert(mensagemErroApi(e, 'Não foi possível curtir.')); } finally { curtir.disabled = false; }
    };
    comentar.onclick = async () => {
        if (!window.exigirLogin()) return;
        const conteudo = prompt('Escreva seu comentário:'); if (!conteudo?.trim()) return;
        try { await api.post(`/posts/${id}/comentarios`, { conteudo }); await listarComentarios(); } catch (e) { alert(mensagemErroApi(e, 'Não foi possível comentar.')); }
    };
    acoes.append(curtir, comentar, ver); card.append(acoes, comentarios);
}

async function carregarNotificacoes() { return window.afasaNotificacoes?.carregar(); }
async function marcarNotificacoesLidas() { return window.afasaNotificacoes?.marcarTodas(); }
let modelosCuradoria;
async function carregarCuradoria() {
    const pendentes = document.querySelector('[data-tab-content="pending"]'), historico = document.querySelector('[data-tab-content="reviewed"]'); if (!pendentes || !historico) return;
    if (!modelosCuradoria) modelosCuradoria = { pendente: pendentes.querySelector('.content-card')?.cloneNode(true), historico: historico.querySelector('.compact-content-card')?.cloneNode(true) };
    pendentes.textContent = 'Carregando conteúdos...'; historico.textContent = 'Carregando histórico...';
    try {
        const [p, h] = await Promise.all([api.get('/curadoria/pendentes'), api.get('/curadoria/historico')]);
        pendentes.replaceChildren(); historico.replaceChildren();
        const lista = [...p.data.posts.map(x => ({ ...x, tipo: 'posts', id: x.id_post })), ...p.data.cursos.map(x => ({ ...x, tipo: 'cursos', id: x.id_curso }))];
        lista.forEach(x => {
            const card = modelosCuradoria.pendente.cloneNode(true);
            card.querySelector('.author-details h4').textContent = x.autor || 'Autor não informado'; card.querySelector('.author-details p').textContent = formatarData(x.data);
            const badge = card.querySelector('.content-badge'); badge.textContent = x.escopo === 'aulas' ? 'Novas aulas' : 'Curso'; badge.className = 'content-badge ' + (x.tipo === 'cursos' ? 'course' : 'recipe');
            card.querySelector('.content-title').textContent = x.nome || `Post #${x.id}`;
            card.querySelector('.content-description').textContent = x.descricao || x.conteudo || '';
            card.querySelector('.content-meta').textContent = x.tempo ? '⏱️ ' + formatarDuracao(x.tempo) : '';
            if (x.tipo === 'cursos') { const botao = document.createElement('button'); botao.type = 'button'; botao.textContent = 'Examinar aulas e materiais'; botao.className = 'link-btn'; botao.onclick = () => window.abrirRevisaoCurso(x.id); card.querySelector('.content-meta').after(botao); }
            // Imagens da composição original são ilustrativas, não dados de autores.
            card.querySelectorAll('img').forEach(img => { img.alt = ''; img.setAttribute('aria-hidden', 'true'); });
            const aprovar = card.querySelector('.btn-approve'), rejeitar = card.querySelector('.btn-reject'); aprovar.removeAttribute('onclick'); rejeitar.removeAttribute('onclick');
            aprovar.addEventListener('click', () => approveContent(x.id, x.tipo)); rejeitar.addEventListener('click', () => rejectContent(x.id, x.tipo)); pendentes.appendChild(card);
        });
        const revisados = h.data.cursos;
        revisados.forEach(x => { const card = modelosCuradoria.historico.cloneNode(true); card.querySelector('.compact-title').textContent = x.nome || `Post #${x.id_post}`; card.querySelector('.compact-author').textContent = x.autor || 'Autor não informado'; const status = card.querySelector('.status-badge'); status.textContent = x.status; status.className = 'status-badge ' + (x.status === 'Aprovado' ? 'approved' : x.status === 'Rejeitado' ? 'rejected' : 'pending'); card.querySelector('.compact-date').textContent = [formatarData(x.data), x.escopo === 'aulas' ? 'Revisão de novas aulas' : null, x.motivo].filter(Boolean).join(' — '); card.querySelectorAll('img').forEach(img => { img.alt = ''; img.setAttribute('aria-hidden', 'true'); }); historico.appendChild(card); });
        if (!lista.length) pendentes.textContent = 'Nenhum conteúdo pendente.'; if (!revisados.length) historico.textContent = 'Nenhuma avaliação registrada.';
        const stats = document.querySelectorAll('.stats-grid .stat-value'); if (stats.length >= 4) { const aprovados = revisados.filter(x => x.status === 'Aprovado'); const hoje = new Date().toLocaleDateString('en-CA'); stats[0].textContent = lista.length; stats[1].textContent = aprovados.filter(x => String(x.data).slice(0, 10) === hoje).length; stats[2].textContent = revisados.length ? Math.round(aprovados.length / revisados.length * 100) + '%' : '—'; stats[3].textContent = revisados.filter(x => x.status === 'Rejeitado').length; }
        const tab = document.querySelector('#curator-tabs [data-tab="pending"]'); if (tab) { const no = [...tab.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim()); if (no) no.textContent = ` Pendentes (${lista.length})`; }
    } catch (error) { pendentes.textContent = mensagemErroApi(error, 'Não foi possível consultar a curadoria.'); historico.textContent = 'Histórico indisponível.'; document.querySelectorAll('.stats-grid .stat-value').forEach(el => el.textContent = '—'); }
}
async function carregarIndicadoresReais() {
    const stats = document.querySelectorAll('.profile-stats .profile-stat-number');
    if (stats.length) {
        stats.forEach(el => el.textContent = '—');
        try { const { data } = await api.get('/perfil/impacto'); stats[1].textContent = data.posts; const barra = document.querySelector('.profile-header .progress-bar'); if (barra?.nextElementSibling) barra.nextElementSibling.textContent = `${data.xp ?? 0} XP`; document.querySelector('.profile-level').textContent = 'Nível não definido'; barra?.querySelector('.progress-fill')?.style.setProperty('width', '0%'); } catch (error) { console.error('Indicadores indisponíveis:', error); }
    }
    const ganhos = document.querySelector('[data-tab-content="earnings"]'); if (ganhos) {
        ganhos.querySelectorAll('.stat-value').forEach(el => el.textContent = '—'); ganhos.querySelector('.payment-amount').textContent = '—'; ganhos.querySelector('.payment-description').textContent = 'Regra financeira ainda não definida no banco.'; ganhos.querySelector('.payment-date').textContent = 'Não disponível'; ganhos.querySelectorAll('.chart-bar').forEach(el => el.style.height = '0%');
        try { const { data } = await api.get('/profissional/visualizacoes'); ganhos.querySelectorAll('.stat-value')[1].textContent = data.reduce((s, c) => s + Number(c.visualizacoes), 0); } catch (error) { console.error('Visualizações indisponíveis:', error); }
    }
}
document.addEventListener('DOMContentLoaded', () => { carregarDetalheCurso(); carregarCuradoria(); carregarIndicadoresReais(); });
