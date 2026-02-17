const prisma = require('./prismaClient');
const fs = require('fs');

async function main() {
    const boards = await prisma.board.findMany();
    const states = await prisma.state.findMany();

    const data = {
        boards: boards.map(b => b.name),
        states: states.map(s => s.name)
    };

    fs.writeFileSync('db-names.json', JSON.stringify(data, null, 2));
}

main().finally(() => prisma.$disconnect());
