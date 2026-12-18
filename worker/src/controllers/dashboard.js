import { M } from "../context.js";

// @desc      GET COUNTS FOR DASHBOARED
// @route     GET /api/v1/dashboard
// @access    protect
export const count = async (req, res) => {
  try {
    if (req.user.userType.role === "Dietician") {
      const pipeline = [
        {
          $match: {
            dietician: String(req.user._id),
          },
        },
        {
          $group: {
            _id: null,
            patients: { $sum: 1 },
            admittedPatients: {
              $sum: {
                $cond: [{ $ne: ["$admissionDate", null] }, 1, 0],
              },
            },
          },
        },
      ];

      const result = await M.Appointment.aggregate(pipeline);

      const { patients, admittedPatients } = result[0];

      res.status(200).json([
        {
          count: admittedPatients,
          title: "Admitted Patients",
          icon: "patient",
          background: "#fbe2f0",
          color: "rgb(252 121 127)",
        },
        {
          count: patients,
          title: "Patients",
          icon: "patient",
          background: "#ebf1fb",
          color: "#5753cd",
        },
      ]);
    } else if (req.user.userType.role === "Admin") {
      const [dieticianCount, patientCount, deliveryManCount] = await Promise.all([
        M.User.countDocuments({ userType: "6471b34d9fb2b29fe0458878" }),
        M.User.countDocuments({ userType: "6471b3849fb2b29fe045887b" }),
        M.User.countDocuments({ userType: "64815bde89e0a44fc31c53b0" }),
      ]);

      // moment(...).startOf("day") / endOf("day"), in UTC (a Worker has no local timezone)
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setUTCHours(23, 59, 59, 999);
      const existingBookingCount = await M.Appointment.countDocuments({
        bookingDate: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      });

      res.status(200).json([
        {
          count: dieticianCount,
          title: "Dietitians",
          icon: "dietitian",
          background: "#fbe2f0",
          color: "rgb(252 121 127)",
        },
        {
          count: patientCount,
          title: "Patients",
          icon: "patient",
          background: "#ebf1fb",
          color: "#5753cd",
        },
        {
          count: deliveryManCount,
          title: "Delivery Man",
          icon: "deliveryMan",
          background: "#ebf1fb",
          color: "#5753cd",
        },
        {
          count: existingBookingCount,
          title: "Booking Count",
          icon: "booking",
          background: "#ebf1fb",
          color: "#5753cd",
        },
      ]);
    }
  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};

// @desc      GET PATIENT COUNTS FOR DASHBOARED
// @route     GET /api/v1/dashboard/dietitian
// @access    protect
export const patientCount = async (req, res) => {
  try {
    const pipeline = [
      {
        $match: {
          dietician: String(req.query.dietitian),
        },
      },
      {
        $group: {
          _id: null,
          patients: { $sum: 1 },
          admittedPatients: {
            $sum: {
              $cond: [{ $ne: ["$admissionDate", null] }, 1, 0],
            },
          },
        },
      },
    ];

    const result = await M.Appointment.aggregate(pipeline);

    const { patients, admittedPatients } = result[0];

    res.status(200).json({
      patients,
      admittedPatients,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};
