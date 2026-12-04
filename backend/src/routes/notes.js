import { Router } from 'express';

//temp in-memory store
const notes = [];
let nextId = 1;

export const notesRouter = Router();

notesRouter.get('/', (_req, res) => {
    res.json(notes);
});

notesRouter.get('/:id', (req, res) => {
    const note = notes.find((n) => n.id === Number(req.params.id));
    if (!note) return res.status(404).json({ error: 'not found!' });
    res.json(note);
});

notesRouter.post('/', (req, res) => {
    const { title, body } = req.body;
    if (!title) return res.status(400).json({ error: 'no title' });

    const note = { id: nextId++, title, body: body ?? '' };
    notes.push(note);
    res.status(201).json(note);
});
