const prisma = require('./prismaClient');

async function main() {
    const boards = await prisma.board.findMany();
    const states = await prisma.state.findMany();

    const boardNames = boards.map(b => b.name);
    const stateNames = states.map(s => s.name);

    console.log('BOARDS_EXIST:', boardNames);
    console.log('STATES_EXIST:', stateNames);

    const targets = {
        boards: ['CBSE', 'ICSE', 'IGCSE'],
        states: ['Andhra Pradesh', 'Maharashtra', 'Karnataka', 'Rajasthan', 'Madhya Pradesh', 'Tamil Nadu', 'Kerala']
    };

    targets.boards.forEach(b => {
        if (!boardNames.includes(b)) console.log(`MISSING BOARD: ${b}`);
    });

    targets.states.forEach(s => {
        if (!stateNames.includes(s)) console.log(`MISSING STATE: ${s}`);
    });
}

main().finally(() => prisma.$disconnect());
