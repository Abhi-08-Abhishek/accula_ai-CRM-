
import { getCallStatus } from '../../services/reminder/callService.js';

export async function getCallStatusController(req, res) {
  try {
    const { userId, companyId } = req.context; // ✅ get from middleware;
    //console.log("companyid userid",userId,companyId)
    if (!userId || !companyId) return res.status(401).json({ success:false, message:'Unauthorized' });
    const { callSid } = req.params;
    const status = await getCallStatus(callSid);
    return res.json({ success:true, data: status });
  } catch (err) {
    console.error('getCallStatusController', err);
    return res.status(500).json({ success:false, message: err.message });
  }
}
