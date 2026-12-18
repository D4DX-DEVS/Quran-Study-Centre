import { M } from "../context.js";
import { isId } from "../db/cast.js";
// const DaySlot = require("../models/DaySlot");

// @desc      CREATE NEW APPOINTMENT
// @route     POST /api/v1/appointments
// @access    protect
export const createAppointment = async (req, res) => {
  console.log("req body", req.body);
  try {
    const bookingSlot = req.body.bookingSlot;

    const isSlotCount = await M.Appointment.countDocuments({ bookingSlot });

    // The original references an undeclared `DaySlot` model (its import is commented out), so this line
    // always throws a ReferenceError and the request ends in the 400 below. Kept as is, on purpose.
    const daySlot = await DaySlot.findById(bookingSlot);
    const maxBookingsPerSlot = daySlot ? daySlot.maxBookingsPerSlot : 0;

    const isSlot = maxBookingsPerSlot - isSlotCount;
    console.log("isSlot:", isSlot);

    if (isSlot <= 0) {
      console.log("limit exceeded");
      return res.send("limit exceeded");
    }

    if (req.body.bookingDate) {
      const targetDate = new Date(req.body.bookingDate);
      const existingBooking = await M.Appointment.aggregate([
        {
          $match: {
            bookingDate: {
              $gte: new Date(targetDate.toISOString().split("T")[0]),
              $lt: new Date(targetDate.toISOString().split("T")[0] + "T23:59:59.999Z"),
            },
          },
        },
      ]);
      req.body.bookingId = `DFMS-${existingBooking.length + 1 || 1}`;
    }

    const newAppointment = await M.Appointment.create({
      ...req.body,
      franchise: req.user?.franchise,
    });

    res.status(200).json({
      success: true,
      message: "Appointment created successfully",
      data: newAppointment,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      GET ALL APPOINTMENT & APPOINTMENTs
// @route     GET /api/v1/appointments
// @access    protect
export const getAppointment = async (req, res) => {
  try {
    const { id, skip, limit, searchkey, startDate, endDate } = req.query;

    if (id && isId(id)) {
      const response = await M.Appointment.findById(id)
        .populate("user")
        //   .populate("timeSlot")
        .populate("dietician");
      // .populate("subscriberMealPlanEntry");
      return res.status(200).json({
        success: true,
        message: "Retrieved specific appointment list",
        response,
      });
    }

    const query = searchkey ? { ...req.filter, bookingId: { $regex: searchkey, $options: "i" } } : req.filter;

    if (req.user?.userType?.role === "Dietician") {
      query.dietician = req.user._id;
      query.franchise = String(req.user.franchise);
    } else if (req.user?.userType?.role === "Admin") {
    } else {
      query.franchise = String(req.user?.franchise);
    }

    if (startDate && endDate) {
      query.bookingDate = {
        $gte: startDate,
        $lte: endDate,
      };
      query.admissionType = "IN";
    }

    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.Appointment.countDocuments(),
      parseInt(skip) === 0 && M.Appointment.countDocuments(query),
      M.Appointment.find(query)
        .sort({ _id: -1 })
        .populate("user")
        .populate("bookingSlot")
        .populate("dietician")
        // .populate("subscriberMealPlanEntry")
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 10),
    ]);

    console.log(data);

    res.status(200).json({
      success: true,
      message: "Retrieved all appointment list",
      response: data,
      count: data.length,
      totalCount: totalCount || 0,
      filterCount: filterCount || 0,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};

// @desc      UPDATE SPECIFIC APPOINTMENT
// @route     PUT /api/v1/appointments/:id
// @access    protect
export const updateAppointment = async (req, res) => {
  try {
    const appointment = await M.Appointment.findByIdAndUpdate(req.body.id, req.body, { new: true });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Appointment updated successfully",
      data: appointment,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err,
    });
  }
};

// @desc      DELETE SPECIFIC APPOINTMENT
// @route     DELETE /api/v1/appointments/:id
// @access    protect
export const deleteAppointment = async (req, res) => {
  try {
    const appointment = await M.Appointment.findByIdAndDelete(req.query.id, {
      new: true,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Appointment deleted successfully",
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err,
    });
  }
};

// @desc      FILTER APPOINTMENT
// @route     GET /api/v1/appointment/filter
// @access    protect
export const filterAppointment = async (req, res) => {
  try {
    const { date, user, bookingSlot, bookingId } = req.query;
    const filters = {};

    // Filter by date
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(date);
      endDate.setDate(endDate.getDate() + 1);
      filters.bookingDate = { $gte: startDate, $lt: endDate };
    }

    // Filter by user
    if (user) {
      filters["user"] = user;
    }

    // Filter by booking slot
    if (bookingSlot) {
      filters.appointmentStatus = bookingSlot;
    }

    // Filter by booking ID
    if (bookingId) {
      filters.bookingId = bookingId;
    }
    const appointments = await M.Appointment.find(filters).populate("user dietician");

    if (!appointments.length) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
        filters,
      });
    }

    res.status(200).json({
      success: true,
      message: "Appointments retrieved successfully",
      date: appointments,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err,
    });
  }
};

// @desc      GET ACTIVE APPOINTMENT & APPOINTMENTs
// @route     GET /api/v1/appointments/active
// @access    protect
export const activeAdmission = async (req, res) => {
  try {
    const { id, skip, limit, searchkey, startDate, endDate } = req.query;

    if (id && isId(id)) {
      const response = await M.Appointment.findById(id)
        .populate("user")
        //   .populate("timeSlot")
        .populate("dietician");
      // .populate("subscriberMealPlanEntry");
      return res.status(200).json({
        success: true,
        message: "Retrieved specific appointment list",
        response,
      });
    }

    const query = searchkey ? { ...req.filter, bookingId: { $regex: searchkey, $options: "i" } } : req.filter;

    if (req.user?.userType?.role === "Dietician") {
      query.dietician = req.user._id;
      query.franchise = String(req.user.franchise);
    } else if (req.user?.userType?.role === "Admin") {
    } else {
      query.franchise = String(req.user.franchise);
    }

    if (startDate && endDate) {
      query.admissionDate = {
        $gte: startDate,
        $lte: endDate,
      };
      query.admissionType = "IN";
    } else {
      query.bookingDate = {
        $gte: startDate,
        $lte: endDate,
      };
      query.admissionType = "IN";
    }
    const [totalCount, filterCount, data] = await Promise.all([
      parseInt(skip) === 0 && M.Appointment.countDocuments(),
      parseInt(skip) === 0 && M.Appointment.countDocuments(query),
      M.Appointment.find(query)
        .sort({ _id: -1 })
        .populate("user")
        .populate("bookingSlot")
        .populate("dietician")
        // .populate("subscriberMealPlanEntry")
        .skip(parseInt(skip) || 0)
        .limit(parseInt(limit) || 10),
    ]);

    res.status(200).json({
      success: true,
      message: "Retrieved all appointment list",
      response: data,
      count: data.length,
      totalCount: totalCount || 0,
      filterCount: filterCount || 0,
    });
  } catch (err) {
    console.log(err);
    res.status(400).json({
      success: false,
      message: err.toString(),
    });
  }
};
