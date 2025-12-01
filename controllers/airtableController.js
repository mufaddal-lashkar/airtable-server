const { fetchBases, fetchTables } = require('../services/airtableService');

exports.getBases = async (req, res) => {
    try {
        const bases = await fetchBases(req.user.accessToken);
        res.json(bases);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching bases' });
    }
};

exports.getTables = async (req, res) => {
    try {
        const tables = await fetchTables(req.user.accessToken, req.params.baseId);
        res.json(tables);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching tables' });
    }
};
