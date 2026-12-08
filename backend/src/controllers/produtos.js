const db = require('../dataBase/connection');
const gerarUrl = require('../utils/gerarUrl.js');
const {
    campoObrigatorio,
    valorNaoNegativo,
    existeRegistro
} = require('../utils');

module.exports = {
   
async listarProdutos(request, response) {
    try {
        const [produtos] = await db.query(
            'SELECT * FROM produto'
        );

        const produtosComImagem = produtos.map((produto) => {
            return {
                ...produto,
                imagem: gerarUrl(produto.imagem, 'imagens', 'sem-img.png')
            };
        });

        return response.status(200).json({
            sucesso: true,
            mensagem: 'Lista de produtos.',
            dados: produtosComImagem
        });

    } catch (error) {
        return response.status(500).json({
            sucesso: false,
            mensagem: 'Erro na requisição.',
            dados: error.message
        });
    }
},

    async cadastrarProdutos(request, response) {
        try {
            const {
                nome,
                descricao,
                tipo,
                custo_direto,
                tempo_producao,
                id_empresa,
                preco_minimo
            } = request.body;

      if (
    !campoObrigatorio(nome) ||
    !campoObrigatorio(descricao) ||
    !campoObrigatorio(tipo) ||
    !campoObrigatorio(custo_direto) ||
    !campoObrigatorio(tempo_producao) ||
    !campoObrigatorio(id_empresa) ||
    !campoObrigatorio(preco_minimo)
) {
    return response.status(400).json({
        sucesso: false,
        mensagem: 'Preencha todos os campos obrigatórios.',
        dados: null
    });
}
if (
    !valorNaoNegativo(custo_direto) ||
    !valorNaoNegativo(tempo_producao) ||
    !valorNaoNegativo(preco_minimo)
) {
    return response.status(400).json({
        sucesso: false,
        mensagem: 'Os valores do produto não podem ser negativos.',
        dados: null
    });
}
const [empresa] = await db.query(
    `SELECT id_empresa
     FROM empresa
     WHERE id_empresa = ?`,
    [id_empresa]
);

if (!existeRegistro(empresa)) {
    return response.status(400).json({
        sucesso: false,
        mensagem: 'A empresa informada não existe.',
        dados: null
    });
}

const imagem = request.file ? request.file.filename : null;

const [resultado] = await db.query(
    `INSERT INTO produto
     (nome, descricao, tipo, custo_direto, tempo_producao, id_empresa, preco_minimo, imagem)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
        nome,
        descricao,
        tipo,
        custo_direto,
        tempo_producao,
        id_empresa,
        preco_minimo,
        imagem
    ]
);

            return response.status(201).json({
                sucesso: true,
                mensagem: 'Produto cadastrado com sucesso.',
                dados: resultado
            });
        } catch(error) {
            return response.status(500).json({
                sucesso: false,
                mensagem: 'Erro na requisição.',
                dados: error.message
            });
        }
    
    },
    async editarProdutos(request, response) {
    try {
        const {
            id_produto,
            nome,
            descricao,
            tipo,
            custo_direto,
            tempo_producao,
            id_empresa,
            preco_minimo
        } = request.body;


const imagem = request.file ? request.file.filename : null;

const [resultado] = await db.query(
    `UPDATE produto
     SET nome = ?,
         descricao = ?,
         tipo = ?,
         custo_direto = ?,
         tempo_producao = ?,
         id_empresa = ?,
         preco_minimo = ?,
         imagem = COALESCE(?, imagem)
     WHERE id_produto = ?`,
    [
        nome,
        descricao,
        tipo,
        custo_direto,
        tempo_producao,
        id_empresa,
        preco_minimo === '' ? null : preco_minimo,
        imagem,
        id_produto
    ]
);


        return response.status(200).json({
            sucesso: true,
            mensagem: 'Produto editado com sucesso.',
            dados: resultado
        });

    } catch(error) {
        return response.status(500).json({
            sucesso: false,
            mensagem: 'Erro na requisição.',
            dados: error.message
        });
    }
},
async apagarProdutos(request, response) {
    try {
        const { id_produto } = request.body;

        const [resultado] = await db.query(
            `DELETE FROM produto
             WHERE id_produto = ?`,
            [id_produto]
        );

        return response.status(200).json({
            sucesso: true,
            mensagem: 'Produto apagado com sucesso.',
            dados: resultado
        });

    } catch(error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
            return response.status(409).json({
                sucesso: false,
                mensagem: 'Este produto possui registros vinculados e não pode ser excluído. Arquive-o para preservar o histórico.',
                dados: null
            });
        }
        return response.status(500).json({
            sucesso: false,
            mensagem: 'Erro na requisição.',
            dados: error.message
        });
    }
},

async arquivarProdutos(request, response) {
    try {
        const { id_produto, ativo = false } = request.body;
        if (!campoObrigatorio(id_produto)) {
            return response.status(400).json({
                sucesso: false,
                mensagem: 'Informe o produto que deseja arquivar.',
                dados: null
            });
        }

        const [resultado] = await db.query(
            'UPDATE produto SET ativo = ? WHERE id_produto = ?',
            [ativo ? 1 : 0, id_produto]
        );
        if (resultado.affectedRows === 0) {
            return response.status(404).json({
                sucesso: false,
                mensagem: 'Produto não encontrado.',
                dados: null
            });
        }

        return response.status(200).json({
            sucesso: true,
            mensagem: ativo ? 'Produto reativado com sucesso.' : 'Produto arquivado com sucesso.',
            dados: resultado
        });
    } catch (error) {
        if (error.code === 'ER_BAD_FIELD_ERROR' && /ativo/i.test(error.message || '')) {
            return response.status(500).json({
                sucesso: false,
                mensagem: 'O banco ainda não está preparado para arquivar produtos. Aplique o script 008-STATUS_PRODUTO.sql e tente novamente.',
                dados: null
            });
        }
        return response.status(500).json({
            sucesso: false,
            mensagem: 'Erro ao arquivar o produto.',
            dados: error.message
        });
    }
},

async listarProdutosComEmpresa(request, response) {
    try {
        const [produtos] = await db.query(
            `SELECT
                produto.nome,
                empresa.nome_fantasia,
                produto.imagem
             FROM produto
             INNER JOIN empresa
                ON produto.id_empresa = empresa.id_empresa`
        );

        const produtosComImagem = produtos.map((produto) => {
            return {
                ...produto,
                imagem: gerarUrl(produto.imagem, 'imagens', 'sem-img.png')
            };
        });

        return response.status(200).json({
            sucesso: true,
            mensagem: 'Lista de produtos com empresa.',
            dados: produtosComImagem
        });

    } catch(error) {
        return response.status(500).json({
            sucesso: false,
            mensagem: 'Erro na requisição.',
            dados: error.message
        });
    }
},

async buscarProdutos(request, response) {
    try {
        const { nome, preco } = request.query;

        const [produtos] = await db.query(
            `SELECT *
             FROM produto
             WHERE nome LIKE ?
             AND custo_direto <= ?`,
            [
                `%${nome}%`,
                preco
            ]
        );

        return response.status(200).json({
            sucesso: true,
            mensagem: 'Busca de produtos.',
            dados: produtos
        });

    } catch(error) {
        return response.status(500).json({
            sucesso: false,
            mensagem: 'Erro na requisição.',
            dados: error.message
        });
    }
},
async listarProdutosPaginados(request, response) {
    try {
        const { pagina = 1, limite = 10 } = request.query;

        const offset = (pagina - 1) * limite;

        const [produtos] = await db.query(
            `SELECT *
             FROM produto
             LIMIT ? OFFSET ?`,
            [
                Number(limite),
                Number(offset)
            ]
        );

        const [total] = await db.query(
            `SELECT COUNT(*) AS total
             FROM produto`
        );

        return response.status(200).json({
            sucesso: true,
            mensagem: 'Lista de produtos paginada.',
            dados: produtos,
            total: total[0].total,
            pagina: Number(pagina),
            limite: Number(limite)
        });

    } catch(error) {
        return response.status(500).json({
            sucesso: false,
            mensagem: 'Erro na requisição.',
            dados: error.message
        });
    }
},
async listarProdutoAleatorio(request, response) {
    try {
        const [produtos] = await db.query(
            `SELECT *
             FROM produto
             ORDER BY RAND()
             LIMIT 1`
        );

        return response.status(200).json({
            sucesso: true,
            mensagem: 'Produto aleatório.',
            dados: produtos
        });

    } catch(error) {
        return response.status(500).json({
            sucesso: false,
            mensagem: 'Erro na requisição.',
            dados: error.message
        });
    }
},
}