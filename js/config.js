const CONFIG = {
  webhookBase: "https://n8n.gruposeac.online/webhook",
  webhookListar: "/vacaciones/listar",
  webhookSolicitar: "/vacaciones/solicitar",
  webhookActualizar: "/vacaciones/actualizar",
  adminPassword: "seac1234",
  semanasAdelante: 26,
  // Feriados oficiales que arrancan un lunes: corren el inicio de esa semana
  FERIADOS_LARGOS: [
    { desde: '2027-02-08', hasta: '2027-02-09' }, // Carnaval (lun y mar)
    { desde: '2027-06-21', hasta: '2027-06-21' }, // Güemes
    { desde: '2027-08-16', hasta: '2027-08-16' }, // San Martín
    { desde: '2027-10-11', hasta: '2027-10-11' }  // Diversidad Cultural
  ]
};
