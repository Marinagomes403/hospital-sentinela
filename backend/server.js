const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(cors());

app.use(express.static(path.join(__dirname, "../frontend")));

const DB_FILE = path.join(__dirname, "db.json");

function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    return {
      usuarios: [],
      pacientes: [],
      triagens: [],
      consultas: [],
      estoque: []
    };
  }

  const db = JSON.parse(fs.readFileSync(DB_FILE));
  db.estoque = db.estoque || [];
  return db;
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// USUARIOS
app.get("/usuarios", (req, res) => {
  const db = readDB();
  res.json(db.usuarios.map(({ usuario, tipo }) => ({ usuario, tipo })));
});

app.post("/usuarios", (req, res) => {
  const { usuario, senha, tipo } = req.body;

  if (typeof usuario !== "string" || !usuario.trim() || typeof senha !== "string" || !senha || !tipo) {
    return res.status(400).json({ erro: "Informe usuário, senha e setor" });
  }

  const db = readDB();
  const nomeUsuario = usuario.trim();

  if (db.usuarios.some(u => u.usuario.toLowerCase() === nomeUsuario.toLowerCase())) {
    return res.status(409).json({ erro: "Este usuário já está cadastrado" });
  }

  const novoUsuario = { usuario: nomeUsuario, senha, tipo };
  db.usuarios.push(novoUsuario);
  writeDB(db);

  res.status(201).json({ usuario: novoUsuario.usuario, tipo: novoUsuario.tipo });
});

// LOGIN
app.post("/login", (req, res) => {
  const db = readDB();

  const user = db.usuarios.find(u =>
    u.usuario === req.body.usuario &&
    u.senha === req.body.senha
  );

  if (!user) {
    return res.status(401).json({
      erro: "Login inválido"
    });
  }

  res.json(user);
});

// ATENDIMENTO
app.post("/atendimento", (req, res) => {
  const db = readDB();
  const nome = typeof req.body.nome === "string" ? req.body.nome.trim() : "";
  if (!nome) return res.status(400).json({ erro: "Informe o nome do paciente" });

  const paciente = {
    id: Date.now(),
    nome,
    cpf: req.body.cpf || "",
    tipo: req.body.tipo || "Particular",
    dataNascimento: req.body.dataNascimento || "",
    sexo: req.body.sexo || "",
    nomeMae: req.body.nomeMae || "",
    estadoCivil: req.body.estadoCivil || "",
    endereco: req.body.endereco || "",
    telefone: req.body.telefone || "",
    email: req.body.email || "",
    contatoEmergencia: req.body.contatoEmergencia || "",
    status: "triagem",
    createdAt: new Date()
  };

  db.pacientes = db.pacientes || [];
  db.pacientes.push(paciente);
  writeDB(db);

  res.status(201).json(paciente);
});

app.get("/pacientes", (req, res) => {
  const db = readDB();
  res.json(db.pacientes || []);
});

// TRIAGEM
app.post("/triagem", (req, res) => {
  const nome = typeof req.body.nome === "string" ? req.body.nome.trim() : "";

  if (!nome) {
    return res.status(400).json({ erro: "Informe o nome do paciente" });
  }

  const db = readDB();

  let risco = req.body.risco;

  if (req.body.temperatura >= 39) {
    risco = "vermelho";
  } else if (req.body.temperatura >= 38) {
    risco = "amarelo";
  } else if (!risco) {
    risco = "verde";
  }

  const triagem = {
    id: Date.now(),
    nome,
    sintoma: req.body.sintoma,
    temperatura: req.body.temperatura,
    alergia: req.body.alergia,
    observacao: req.body.observacao,
    risco,
    status: "aguardando_medico",
    createdAt: new Date()
  };

  db.triagens = db.triagens || [];

  try {
    db.triagens.push(triagem);
    writeDB(db);
  } catch (erro) {
    console.error("Erro ao salvar triagem no banco de dados:", erro);
    return res.status(500).json({ erro: "Não foi possível salvar a triagem no banco de dados" });
  }

  res.status(201).json(triagem);
});

// LISTAR TRIAGENS
app.get("/triagens", (req, res) => {
  const db = readDB();
  res.json(db.triagens);
});

// TV
app.get("/tv/chamada", (req, res) => {
  const db = readDB();
  const historico = db.tvChamadas || [];
  res.json({ chamada: historico[0] || null, historico });
});

app.post("/tv/chamada", (req, res) => {
  const paciente = typeof req.body.paciente === "string"
    ? req.body.paciente.trim()
    : "";
  const localNumero = typeof req.body.localNumero === "string"
    ? req.body.localNumero.trim()
    : "";

  if (!paciente || !/^\d+$/.test(localNumero)) {
    return res.status(400).json({ erro: "Informe o nome do paciente e um número de guichê válido" });
  }

  const db = readDB();
  db.tvChamadas = db.tvChamadas || [];
  const chamada = {
    id: Date.now(),
    paciente,
    localTipo: "GUICHÊ",
    localNumero,
    createdAt: new Date()
  };

  db.tvChamadas.unshift(chamada);
  db.tvChamadas = db.tvChamadas.slice(0, 20);
  writeDB(db);

  res.status(201).json({ chamada });
});

// IMPLEMENTADO: rota com lista fixa de medicações
app.get("/lista-medicacoes", (req, res) => {
  res.json([
    "Dipirona",
    "Paracetamol",
    "Ibuprofeno",
    "Amoxicilina",
    "Azitromicina",
    "Loratadina",
    "Omeprazol",
    "Buscopan",
    "Dramin",
    "Soro fisiológico"
  ]);
});

// CONSULTA
app.post("/consulta", (req, res) => {
  const db = readDB();
  const paciente = typeof req.body.paciente === "string" ? req.body.paciente.trim() : "";
  const medicacao = typeof req.body.medicacao === "string" ? req.body.medicacao.trim() : "";
  if (!paciente || !medicacao) {
    return res.status(400).json({ erro: "Informe o paciente e a medicação" });
  }

  const consulta = {
    id: Date.now(),
    paciente,
    diagnostico: req.body.diagnostico || "",
    medicacao,
    obs: req.body.obs || "",
    createdAt: new Date()
  };

  db.consultas = db.consultas || [];
  db.consultas.push(consulta);
  writeDB(db);

  res.status(201).json(consulta);
});

// MEDICAÇÕES
app.get("/medicacoes", (req, res) => {
  const db = readDB();
  res.json(db.consultas);
});

// ESTOQUE
app.get("/estoque", (req, res) => {
  const db = readDB();
  res.json(db.estoque);
});

app.post("/estoque", (req, res) => {
  const nome = typeof req.body.nome === "string" ? req.body.nome.trim() : "";
  const quantidade = Number(req.body.quantidade);
  const unidade = typeof req.body.unidade === "string" ? req.body.unidade.trim() : "";
  const categoria = typeof req.body.categoria === "string" ? req.body.categoria.trim() : "";

  if (!nome) return res.status(400).json({ erro: "Informe o nome do medicamento" });
  if (!Number.isInteger(quantidade) || quantidade <= 0) {
    return res.status(400).json({ erro: "Informe uma quantidade válida" });
  }

  const db = readDB();
  let medicamento = db.estoque.find(m =>
    m.nome.toLowerCase() === nome.toLowerCase()
  );
  let entradaEmExistente = false;

  if (medicamento) {
    entradaEmExistente = true;
    medicamento.quantidade = Number(medicamento.quantidade) + quantidade;
    medicamento.unidade = unidade || medicamento.unidade;
    medicamento.categoria = categoria || medicamento.categoria;
  } else {
    medicamento = {
      id: Date.now(),
      nome,
      quantidade,
      unidade: unidade || "unidades",
      categoria: categoria || "Geral"
    };
    db.estoque.push(medicamento);
  }

  writeDB(db);
  res.status(entradaEmExistente ? 200 : 201).json({
    medicamento,
    entradaEmExistente
  });
});

app.patch("/estoque/:id", (req, res) => {
  const db = readDB();
  const id = Number(req.params.id);
  const ajuste = Number(req.body.quantidade);
  const medicamento = db.estoque.find(m => Number(m.id) === id);

  if (!medicamento) return res.status(404).json({ erro: "Medicamento não encontrado" });
  if (!Number.isInteger(ajuste)) return res.status(400).json({ erro: "Quantidade inválida" });

  const novaQuantidade = Number(medicamento.quantidade) + ajuste;
  if (novaQuantidade < 0) {
    return res.status(400).json({ erro: "A quantidade não pode ficar negativa" });
  }

  medicamento.quantidade = novaQuantidade;
  writeDB(db);
  res.json({ medicamento });
});

app.delete("/estoque/:id", (req, res) => {
  const db = readDB();
  const id = Number(req.params.id);
  const index = db.estoque.findIndex(m => Number(m.id) === id);

  if (index === -1) return res.status(404).json({ erro: "Medicamento não encontrado" });

  const removido = db.estoque.splice(index, 1)[0];
  writeDB(db);
  res.json({ medicamento: removido });
});

// START
const PORT = process.env.PORT
            || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}/`);
});
