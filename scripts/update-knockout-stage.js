require('dotenv').config();

const connectDB = require('../config/db');
const mongoose = require('mongoose');
const { resolveGroupStageAndProgress } = require('../services/tournamentService');

async function main() {
	await connectDB();

	const resolved = await resolveGroupStageAndProgress();

	if (!resolved) {
		console.log('A fase de grupos ainda nao terminou; o mata-mata nao foi recalculado.');
		await mongoose.disconnect();
		return;
	}

	console.log('Mata-mata recalculado com base nos resultados da fase de grupos.');

	await mongoose.disconnect();
}

main().catch(async (err) => {
	console.error('Erro ao atualizar a fase de mata-mata:', err);

	try {
		await mongoose.disconnect();
	} catch (closeErr) {
		console.error('Erro ao encerrar conexão com o banco:', closeErr);
	}

	process.exit(1);
});
