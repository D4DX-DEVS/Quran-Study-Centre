// Generated from the Mongoose models; do not edit by hand.
export default {
 "AboutUs": {
  "collection": "aboutus",
  "timestamps": true,
  "paths": {
   "title": {
    "t": "String"
   },
   "description": {
    "t": "String"
   },
   "image": {
    "t": "String"
   },
   "landingTitle": {
    "t": "String"
   },
   "landingDescription": {
    "t": "String"
   },
   "landingMainbanner": {
    "t": "String"
   },
   "landingStoryImage": {
    "t": "String"
   },
   "landingStoryImages": {
    "t": "Array",
    "of": "String",
    "default": []
   },
   "welcomeEyebrow": {
    "t": "String",
    "default": "Welcome to"
   },
   "welcomeTitleLine1": {
    "t": "String",
    "default": "Quran Study"
   },
   "welcomeTitleHighlight": {
    "t": "String",
    "default": "Centre Kerala"
   },
   "welcomeDescription": {
    "t": "String",
    "default": "A dedicated platform for learning, understanding and living by the Quran. Join our mission to spread Quranic knowledge and build a community of learners."
   },
   "welcomeImage": {
    "t": "String"
   },
   "email": {
    "t": "String"
   },
   "mobile": {
    "t": "String"
   },
   "footerText": {
    "t": "String"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "AlliedInitiative": {
  "collection": "alliedinitiatives",
  "timestamps": true,
  "paths": {
   "key": {
    "t": "String",
    "required": true,
    "trim": true,
    "maxlength": 60,
    "match": "^[a-z0-9]+(?:-[a-z0-9]+)*$"
   },
   "link": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 500
   },
   "coordinators": {
    "t": "Array",
    "of": "Object",
    "default": []
   },
   "coordinators.name": {
    "t": "String",
    "required": true,
    "trim": true,
    "maxlength": 100,
    "inArr": true
   },
   "coordinators.phone": {
    "t": "String",
    "required": true,
    "trim": true,
    "inArr": true
   },
   "coordinators._id": {
    "t": "ObjectId",
    "inArr": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "Appointment": {
  "collection": "appointments",
  "timestamps": true,
  "paths": {
   "user": {
    "t": "ObjectId",
    "ref": "User"
   },
   "bookingId": {
    "t": "String"
   },
   "bookingDate": {
    "t": "Date"
   },
   "bookingSlot": {
    "t": "ObjectId",
    "ref": "DaySlot"
   },
   "day": {
    "t": "String",
    "enum": [
     "Sunday",
     "Monday",
     "Tuesday",
     "Wednesday",
     "Thursday",
     "Friday",
     "Saturday"
    ]
   },
   "numBookings": {
    "t": "String"
   },
   "dietician": {
    "t": "ObjectId",
    "ref": "User"
   },
   "dischargeDate": {
    "t": "Date",
    "default": null
   },
   "admissionDate": {
    "t": "Date",
    "default": null
   },
   "admissionType": {
    "t": "String",
    "default": "IN"
   },
   "roomNumber": {
    "t": "String"
   },
   "appointmentStatus": {
    "t": "String",
    "enum": [
     "Scheduled",
     "In Progress",
     "Closed"
    ],
    "default": "Scheduled"
   },
   "franchise": {
    "t": "ObjectId",
    "ref": "Franchise"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "Area": {
  "collection": "areas",
  "timestamps": false,
  "paths": {
   "district": {
    "t": "ObjectId",
    "ref": "District"
   },
   "area": {
    "t": "String"
   },
   "_id": {
    "t": "ObjectId"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "CenterRegistration": {
  "collection": "centerregistrations",
  "timestamps": true,
  "paths": {
   "nameOfCenter": {
    "t": "String"
   },
   "centerType": {
    "t": "String",
    "enum": [
     "Male",
     "Female",
     "Mixed"
    ]
   },
   "studentsCountMale": {
    "t": "String",
    "default": "0"
   },
   "studentsCountFemale": {
    "t": "String",
    "default": "0"
   },
   "studentsCountTotal": {
    "t": "String"
   },
   "district": {
    "t": "ObjectId",
    "ref": "District"
   },
   "area": {
    "t": "ObjectId",
    "ref": "Area"
   },
   "halqaName": {
    "t": "String"
   },
   "AreaQscCoOrdinatorName": {
    "t": "String"
   },
   "mobNumberOfAreaQscCoOrdinator": {
    "t": "String"
   },
   "affiliationNo": {
    "t": "String"
   },
   "status": {
    "t": "Boolean",
    "default": true
   },
   "slNo": {
    "t": "String"
   },
   "centerCode": {
    "t": "String",
    "trim": true,
    "uppercase": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "CertificateManagement": {
  "collection": "certificatemanagements",
  "timestamps": true,
  "paths": {
   "hallTicket": {
    "t": "String"
   },
   "examCertificate": {
    "t": "String"
   },
   "stateExamCertificate": {
    "t": "String"
   },
   "districtExamCertificate": {
    "t": "String"
   },
   "stateExamCertificateRegular": {
    "t": "String"
   },
   "stateExamCertificatePrivate": {
    "t": "String"
   },
   "districtExamCertificateRegular": {
    "t": "String"
   },
   "districtExamCertificatePrivate": {
    "t": "String"
   },
   "affiliationCertificate": {
    "t": "String"
   },
   "affiliationCertificateName": {
    "t": "String"
   },
   "affiliationCertificateUpdatedAt": {
    "t": "Date"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "Counter": {
  "collection": "counters",
  "timestamps": false,
  "paths": {
   "_id": {
    "t": "String"
   },
   "seq": {
    "t": "Number",
    "default": 0
   }
  }
 },
 "District": {
  "collection": "districts",
  "timestamps": false,
  "paths": {
   "district": {
    "t": "String"
   },
   "code": {
    "t": "String"
   },
   "_id": {
    "t": "ObjectId"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "DocumentTemplate": {
  "collection": "documenttemplates",
  "timestamps": true,
  "paths": {
   "key": {
    "t": "String",
    "enum": [
     "hallTicket",
     "examCertificate"
    ],
    "required": true
   },
   "files": {
    "t": "Object",
    "default": {}
   },
   "files.$*": {
    "t": "Object"
   },
   "files.$*.key": {
    "t": "String",
    "required": true
   },
   "files.$*.name": {
    "t": "String",
    "default": ""
   },
   "files.$*.contentType": {
    "t": "String",
    "default": ""
   },
   "files.$*.size": {
    "t": "Number",
    "default": 0
   },
   "files.$*.width": {
    "t": "Number"
   },
   "files.$*.height": {
    "t": "Number"
   },
   "files.$*.updatedAt": {
    "t": "Date",
    "default": "$now"
   },
   "text.examYear": {
    "t": "String",
    "trim": true,
    "maxlength": 4
   },
   "text.examDate": {
    "t": "String",
    "trim": true,
    "maxlength": 40
   },
   "text.examTime": {
    "t": "String",
    "trim": true,
    "maxlength": 40
   },
   "textUpdatedAt": {
    "t": "Date"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "ErrorLog": {
  "collection": "errorlogs",
  "timestamps": true,
  "paths": {
   "date": {
    "t": "Date",
    "default": "$now"
   },
   "api": {
    "t": "String"
   },
   "method": {
    "t": "String"
   },
   "headers": {
    "t": "String"
   },
   "query": {
    "t": "String"
   },
   "body": {
    "t": "String"
   },
   "user": {
    "t": "ObjectId",
    "ref": "User",
    "default": null
   },
   "error.message": {
    "t": "String"
   },
   "error.stack": {
    "t": "String"
   },
   "status": {
    "t": "String"
   },
   "franchise": {
    "t": "ObjectId",
    "ref": "Franchise"
   },
   "addedBy": {
    "t": "ObjectId",
    "ref": "User"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "ExamAttempt": {
  "collection": "examattempts",
  "timestamps": true,
  "paths": {
   "exam": {
    "t": "ObjectId",
    "ref": "OnlineExam",
    "required": true
   },
   "user": {
    "t": "ObjectId",
    "ref": "ExamRegistration",
    "required": true
   },
   "startedAt": {
    "t": "Date",
    "default": "$now"
   },
   "completedAt": {
    "t": "Date",
    "default": null
   },
   "totalTimeTaken": {
    "t": "Number",
    "default": 0
   },
   "totalScore": {
    "t": "Number",
    "default": 0
   },
   "maxScore": {
    "t": "Number",
    "default": 0
   },
   "totalCorrect": {
    "t": "Number",
    "default": 0
   },
   "totalWrong": {
    "t": "Number",
    "default": 0
   },
   "totalSkipped": {
    "t": "Number",
    "default": 0
   },
   "isPassed": {
    "t": "Boolean",
    "default": false
   },
   "percentage": {
    "t": "Number",
    "default": 0
   },
   "attemptType": {
    "t": "String",
    "enum": [
     "exam",
     "practice"
    ],
    "default": "exam"
   },
   "status": {
    "t": "String",
    "enum": [
     "in_progress",
     "completed",
     "abandoned"
    ],
    "default": "in_progress"
   },
   "questionOrder": {
    "t": "Array",
    "of": "ObjectId",
    "ref": "QuestionPool"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "ExamCenterRegistration": {
  "collection": "examcenterregistrations",
  "timestamps": true,
  "paths": {
   "centerName": {
    "t": "String"
   },
   "district": {
    "t": "ObjectId",
    "ref": "District"
   },
   "status": {
    "t": "Boolean"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "ExamRegistration": {
  "collection": "examregistrations",
  "timestamps": true,
  "paths": {
   "district": {
    "t": "ObjectId",
    "ref": "District",
    "setter": true
   },
   "area": {
    "t": "ObjectId",
    "ref": "Area"
   },
   "nameOfApplicant": {
    "t": "String"
   },
   "address": {
    "t": "String"
   },
   "pincode": {
    "t": "String"
   },
   "age": {
    "t": "Number"
   },
   "mobileNumber": {
    "t": "Number"
   },
   "email": {
    "t": "String"
   },
   "educationalQualification": {
    "t": "String"
   },
   "feeDetails": {
    "t": "Number"
   },
   "nameOfExamAppearingNow": {
    "t": "ObjectId",
    "ref": "ExamType",
    "setter": true
   },
   "status": {
    "t": "String",
    "enum": [
     "Private",
     "Regular"
    ]
   },
   "centerRegistration": {
    "t": "ObjectId",
    "ref": "CenterRegistration",
    "setter": true
   },
   "examCenter": {
    "t": "ObjectId",
    "ref": "ExamCenterRegistration",
    "setter": true
   },
   "assignedExamCenter": {
    "t": "ObjectId",
    "ref": "CenterRegistration",
    "setter": true
   },
   "assignedByClubbing": {
    "t": "Boolean",
    "default": false
   },
   "affiliation": {
    "t": "String"
   },
   "whatsappNumber": {
    "t": "Number"
   },
   "regno": {
    "t": "String"
   },
   "gender": {
    "t": "String",
    "enum": [
     "Male",
     "Female"
    ]
   },
   "outsideCenter": {
    "t": "String",
    "enum": [
     "Yes",
     "No"
    ]
   },
   "examDistrict": {
    "t": "ObjectId",
    "ref": "District",
    "setter": true
   },
   "outsideExamCenter": {
    "t": "ObjectId",
    "ref": "ExamCenterRegistration",
    "setter": true
   },
   "examName": {
    "t": "String",
    "setter": true
   },
   "examSyllabus": {
    "t": "String",
    "setter": true
   },
   "examInOtherDistrict": {
    "t": "String",
    "enum": [
     "Yes",
     "No"
    ]
   },
   "crossDistrictExamDistrict": {
    "t": "ObjectId",
    "ref": "District",
    "setter": true
   },
   "crossDistrictExamCenter": {
    "t": "ObjectId",
    "ref": "CenterRegistration",
    "setter": true
   },
   "examYear": {
    "t": "Number"
   },
   "mobileYearKey": {
    "t": "String",
    "hidden": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "ExamResponse": {
  "collection": "examresponses",
  "timestamps": true,
  "paths": {
   "attempt": {
    "t": "ObjectId",
    "ref": "ExamAttempt",
    "required": true
   },
   "question": {
    "t": "ObjectId",
    "ref": "QuestionPool",
    "required": true
   },
   "selectedAnswer": {
    "t": "String",
    "enum": [
     "A",
     "B",
     "C",
     "D",
     null
    ],
    "default": null
   },
   "isCorrect": {
    "t": "Boolean",
    "default": false
   },
   "timeTaken": {
    "t": "Number",
    "default": 0
   },
   "score": {
    "t": "Number",
    "default": 0
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "ExamScore": {
  "collection": "examscores",
  "timestamps": false,
  "paths": {
   "student": {
    "t": "ObjectId",
    "ref": "ExamRegistration"
   },
   "exam": {
    "t": "ObjectId",
    "ref": "ExamType"
   },
   "score": {
    "t": "Number"
   },
   "grade": {
    "t": "String"
   },
   "_id": {
    "t": "ObjectId"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "ExamSettings": {
  "collection": "examsettings",
  "timestamps": true,
  "paths": {
   "year": {
    "t": "Number",
    "required": true
   },
   "minCountForExamCentre": {
    "t": "Number",
    "default": 5,
    "min": 1
   },
   "allocationLocked": {
    "t": "Boolean",
    "default": false
   },
   "allocationLockedAt": {
    "t": "Date",
    "default": null
   },
   "autoRecomputeOnSubmit": {
    "t": "Boolean",
    "default": true
   },
   "isCurrent": {
    "t": "Boolean",
    "default": false
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "ExamType": {
  "collection": "examtypes",
  "timestamps": true,
  "paths": {
   "examType": {
    "t": "String"
   },
   "examShortName": {
    "t": "String",
    "trim": true
   },
   "description": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "examLevel": {
    "t": "String",
    "enum": [
     "State",
     "District"
    ],
    "default": "District"
   },
   "examCategory": {
    "t": "String",
    "enum": [
     "Regular",
     "Private"
    ],
    "default": "Regular"
   },
   "sortOrder": {
    "t": "Number",
    "default": 0
   },
   "stageDigit": {
    "t": "Number",
    "default": null
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "FloatingSettings": {
  "collection": "floatingsettings",
  "timestamps": true,
  "paths": {
   "centerRegistration": {
    "t": "Boolean",
    "default": false
   },
   "hallTicket": {
    "t": "Boolean",
    "default": false
   },
   "examRegistration": {
    "t": "Boolean",
    "default": false
   },
   "downloads": {
    "t": "Boolean",
    "default": true
   },
   "questionBank": {
    "t": "Boolean"
   },
   "modelQuestions": {
    "t": "Boolean",
    "default": false
   },
   "syllabus": {
    "t": "Boolean",
    "default": true
   },
   "material": {
    "t": "Boolean",
    "default": true
   },
   "about": {
    "t": "Boolean",
    "default": false
   },
   "leadership": {
    "t": "Boolean",
    "default": true
   },
   "result": {
    "t": "Boolean",
    "default": false
   },
   "examInstruction": {
    "t": "Boolean",
    "default": false
   },
   "verifyRegistration": {
    "t": "Boolean",
    "default": true
   },
   "showPublicSnapshot": {
    "t": "Boolean",
    "default": true
   },
   "examInstructions": {
    "t": "Object"
   },
   "examInstructions.heading": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 200
   },
   "examInstructions.intro": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 4000
   },
   "examInstructions.items": {
    "t": "Array",
    "of": "String",
    "default": []
   },
   "alliedInitiatives": {
    "t": "Array",
    "of": "Object"
   },
   "alliedInitiatives.key": {
    "t": "String",
    "required": true,
    "trim": true,
    "maxlength": 60,
    "inArr": true
   },
   "alliedInitiatives.name": {
    "t": "String",
    "required": true,
    "trim": true,
    "maxlength": 80,
    "inArr": true
   },
   "alliedInitiatives.description": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 600,
    "inArr": true
   },
   "copy.heroEyebrow": {
    "t": "String",
    "default": "QSC Kerala public portal",
    "trim": true
   },
   "copy.heroStoryBadge": {
    "t": "String",
    "default": "Simple by design",
    "trim": true
   },
   "copy.heroStoryTitle": {
    "t": "String",
    "default": "QSC പരീക്ഷാ ഫീസ് അടക്കാനുള്ള QR കോഡ്",
    "trim": true
   },
   "copy.heroStoryDescription": {
    "t": "String",
    "default": "The public page stays clean while all public-facing numbers and messaging remain editable from the admin side.",
    "trim": true
   },
   "copy.quickAccessKicker": {
    "t": "String",
    "default": "Quick access",
    "trim": true
   },
   "copy.quickAccessTitle": {
    "t": "String",
    "default": "Public actions without clutter",
    "trim": true
   },
   "copy.quickAccessDescription": {
    "t": "String",
    "default": "Only the important public entry points stay visible. Admins can turn each action on or off from Landing Page Settings.",
    "trim": true
   },
   "copy.snapshotKicker": {
    "t": "String",
    "default": "State snapshot",
    "trim": true
   },
   "copy.snapshotTitle": {
    "t": "String",
    "default": "Editable public snapshot",
    "trim": true
   },
   "copy.snapshotDescription": {
    "t": "String",
    "default": "Only admin-approved state-level totals appear here. No district-wise breakdown is exposed on the public page.",
    "trim": true
   },
   "copy.adminNote": {
    "t": "String",
    "default": "Landing headline and footer copy come from About Us. Quick actions and public snapshot values come from Landing Page Settings.",
    "trim": true
   },
   "copy.copyrightText": {
    "t": "String",
    "default": "Copyright {year} Quran Study Centre Kerala. All rights reserved.",
    "trim": true
   },
   "copy.poweredByText": {
    "t": "String",
    "default": "D4DX.co",
    "trim": true
   },
   "copy.poweredByUrl": {
    "t": "String",
    "default": "https://d4dx.co/",
    "trim": true
   },
   "copy.footerLinksLabel": {
    "t": "String",
    "default": "Public links",
    "trim": true
   },
   "copy.footerContactLabel": {
    "t": "String",
    "default": "Contact",
    "trim": true
   },
   "contact.email": {
    "t": "String",
    "default": "",
    "trim": true,
    "lowercase": true,
    "maxlength": 120
   },
   "contact.phone": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 20
   },
   "contact.address": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 300
   },
   "contact.mapUrl": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 2000
   },
   "heroStats": {
    "t": "Array",
    "of": "Object",
    "default": [
     {
      "label": "Districts",
      "value": "18"
     },
     {
      "label": "Areas",
      "value": "181"
     },
     {
      "label": "Study Centres",
      "value": "785"
     },
     {
      "label": "Students",
      "value": "15,979"
     }
    ]
   },
   "heroStats.label": {
    "t": "String",
    "default": "",
    "trim": true,
    "inArr": true
   },
   "heroStats.value": {
    "t": "String",
    "default": "",
    "trim": true,
    "inArr": true
   },
   "snapshotCards": {
    "t": "Array",
    "of": "Object",
    "default": [
     {
      "label": "District coverage",
      "value": "18",
      "description": "Total districts currently managed under the state-level network."
     },
     {
      "label": "Operational areas",
      "value": "181",
      "description": "Configured area structure across the state."
     },
     {
      "label": "Study centres",
      "value": "785",
      "description": "Approved centres presently reflected in the system."
     },
     {
      "label": "Students reached",
      "value": "15,979",
      "description": "Current public-facing total for connected students."
     }
    ]
   },
   "snapshotCards.label": {
    "t": "String",
    "default": "",
    "trim": true,
    "inArr": true
   },
   "snapshotCards.value": {
    "t": "String",
    "default": "",
    "trim": true,
    "inArr": true
   },
   "snapshotCards.description": {
    "t": "String",
    "default": "",
    "trim": true,
    "inArr": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "Franchise": {
  "collection": "franchises",
  "timestamps": true,
  "paths": {
   "franchiseCode": {
    "t": "Number"
   },
   "name": {
    "t": "String"
   },
   "logo": {
    "t": "String"
   },
   "location": {
    "t": "String"
   },
   "email": {
    "t": "String"
   },
   "phone": {
    "t": "String"
   },
   "contactName": {
    "t": "String"
   },
   "subscriptionDate": {
    "t": "Date"
   },
   "franchisePackage": {
    "t": "ObjectId",
    "ref": "FranchisePackage"
   },
   "primaryColor": {
    "t": "String"
   },
   "secondaryColor": {
    "t": "String"
   },
   "textPrimaryColor": {
    "t": "String"
   },
   "textSecondaryColor": {
    "t": "String"
   },
   "textTertiaryColor": {
    "t": "String"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "HallTicket": {
  "collection": "halltickets",
  "timestamps": true,
  "paths": {
   "nameOfApplicant": {
    "t": "ObjectId",
    "ref": "ExamRegistration",
    "required": true
   },
   "pdfUrl": {
    "t": "String",
    "default": null
   },
   "status": {
    "t": "String",
    "enum": [
     "pending",
     "generated",
     "failed"
    ],
    "default": "pending"
   },
   "error": {
    "t": "String",
    "default": null
   },
   "generatedAt": {
    "t": "Date",
    "default": null
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "LeadershipArea": {
  "collection": "leadershipareas",
  "timestamps": true,
  "paths": {
   "areaName": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "districtName": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "coordinator1": {
    "t": "Object",
    "default": {}
   },
   "coordinator1.name": {
    "t": "String",
    "default": ""
   },
   "coordinator1.position": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "coordinator1.phone": {
    "t": "String",
    "default": ""
   },
   "coordinator1.photo": {
    "t": "String",
    "default": ""
   },
   "coordinator1.gender": {
    "t": "String",
    "default": ""
   },
   "coordinator2": {
    "t": "Object",
    "default": {}
   },
   "coordinator2.name": {
    "t": "String",
    "default": ""
   },
   "coordinator2.position": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "coordinator2.phone": {
    "t": "String",
    "default": ""
   },
   "coordinator2.photo": {
    "t": "String",
    "default": ""
   },
   "coordinator2.gender": {
    "t": "String",
    "default": ""
   },
   "members": {
    "t": "Array",
    "of": "Object"
   },
   "members.name": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "members.position": {
    "t": "String",
    "default": "",
    "trim": true,
    "inArr": true
   },
   "members.phone": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "members.photo": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "members.gender": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "members._id": {
    "t": "ObjectId",
    "inArr": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "LeadershipDistrict": {
  "collection": "leadershipdistricts",
  "timestamps": true,
  "paths": {
   "districtName": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "coordinator1": {
    "t": "Object",
    "default": {}
   },
   "coordinator1.name": {
    "t": "String",
    "default": ""
   },
   "coordinator1.position": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "coordinator1.phone": {
    "t": "String",
    "default": ""
   },
   "coordinator1.photo": {
    "t": "String",
    "default": ""
   },
   "coordinator1.gender": {
    "t": "String",
    "default": ""
   },
   "coordinator2": {
    "t": "Object",
    "default": {}
   },
   "coordinator2.name": {
    "t": "String",
    "default": ""
   },
   "coordinator2.position": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "coordinator2.phone": {
    "t": "String",
    "default": ""
   },
   "coordinator2.photo": {
    "t": "String",
    "default": ""
   },
   "coordinator2.gender": {
    "t": "String",
    "default": ""
   },
   "members": {
    "t": "Array",
    "of": "Object"
   },
   "members.name": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "members.position": {
    "t": "String",
    "default": "",
    "trim": true,
    "inArr": true
   },
   "members.phone": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "members.photo": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "members.gender": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "members._id": {
    "t": "ObjectId",
    "inArr": true
   },
   "headquarters": {
    "t": "Object",
    "default": {}
   },
   "headquarters.name": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "headquarters.address": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 500
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "LeadershipState": {
  "collection": "leadershipstates",
  "timestamps": true,
  "paths": {
   "director": {
    "t": "Object",
    "default": {}
   },
   "director.name": {
    "t": "String",
    "default": ""
   },
   "director.position": {
    "t": "String",
    "default": ""
   },
   "director.photo": {
    "t": "String",
    "default": ""
   },
   "director.gender": {
    "t": "String",
    "default": ""
   },
   "director.phone": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "coordinator1": {
    "t": "Object",
    "default": {}
   },
   "coordinator1.name": {
    "t": "String",
    "default": ""
   },
   "coordinator1.position": {
    "t": "String",
    "default": ""
   },
   "coordinator1.photo": {
    "t": "String",
    "default": ""
   },
   "coordinator1.gender": {
    "t": "String",
    "default": ""
   },
   "coordinator1.phone": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "coordinator2": {
    "t": "Object",
    "default": {}
   },
   "coordinator2.name": {
    "t": "String",
    "default": ""
   },
   "coordinator2.position": {
    "t": "String",
    "default": ""
   },
   "coordinator2.photo": {
    "t": "String",
    "default": ""
   },
   "coordinator2.gender": {
    "t": "String",
    "default": ""
   },
   "coordinator2.phone": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "headquarters": {
    "t": "Object",
    "default": {}
   },
   "headquarters.name": {
    "t": "String",
    "default": "",
    "trim": true
   },
   "headquarters.address": {
    "t": "String",
    "default": "",
    "trim": true,
    "maxlength": 500
   },
   "leaders": {
    "t": "Array",
    "of": "Object"
   },
   "leaders.name": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "leaders.position": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "leaders.photo": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "leaders.gender": {
    "t": "String",
    "default": "",
    "inArr": true
   },
   "leaders.phone": {
    "t": "String",
    "default": "",
    "trim": true,
    "inArr": true
   },
   "leaders._id": {
    "t": "ObjectId",
    "inArr": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "LoginLog": {
  "collection": "loginlogs",
  "timestamps": false,
  "paths": {
   "user": {
    "t": "ObjectId",
    "required": true,
    "ref": "User"
   },
   "loginTime": {
    "t": "Date",
    "required": true,
    "default": "$now"
   },
   "ipAddress": {
    "t": "String",
    "required": true
   },
   "userAgent": {
    "t": "String",
    "required": true
   },
   "status": {
    "t": "String",
    "required": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "MaterialAccess": {
  "collection": "materialaccesses",
  "timestamps": true,
  "paths": {
   "area": {
    "t": "ObjectId",
    "ref": "Area",
    "required": true
   },
   "district": {
    "t": "ObjectId",
    "ref": "District",
    "required": true
   },
   "password": {
    "t": "String",
    "required": true,
    "uppercase": true,
    "trim": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "Menu": {
  "collection": "menus",
  "timestamps": true,
  "paths": {
   "label": {
    "t": "String",
    "required": true
   },
   "sequence": {
    "t": "Number",
    "required": true
   },
   "icon": {
    "t": "String",
    "required": true
   },
   "status": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "isLink": {
    "t": "Boolean",
    "required": true,
    "default": false
   },
   "path": {
    "t": "String",
    "required": true
   },
   "hideMenu": {
    "t": "Boolean",
    "required": true,
    "default": false
   },
   "hideHeader": {
    "t": "Boolean",
    "required": true,
    "default": false
   },
   "showInMenu": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "element": {
    "t": "String",
    "required": true
   },
   "itemOpenInSlug": {
    "t": "Boolean",
    "default": false
   },
   "franchise": {
    "t": "ObjectId",
    "ref": "Franchise"
   },
   "menuGroup": {
    "t": "String",
    "required": true,
    "default": ""
   },
   "statusChangedAt": {
    "t": "Date"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "MenuItem": {
  "collection": "menuitems",
  "timestamps": true,
  "paths": {
   "title": {
    "t": "String",
    "required": true
   },
   "subMenuType": {
    "t": "String",
    "enum": [
     "itemmenu",
     "sub-menu",
     "information-page",
     "label",
     "custom-page"
    ],
    "required": true
   },
   "parentId": {
    "t": "ObjectId",
    "ref": "MenuItem",
    "default": null
   },
   "project": {
    "t": "ObjectId",
    "ref": "Project",
    "required": true
   },
   "model": {
    "t": "ObjectId",
    "ref": "Model",
    "setter": true
   },
   "element": {
    "t": "String"
   },
   "path": {
    "t": "String"
   },
   "order": {
    "t": "Number",
    "default": 0
   },
   "icon": {
    "t": "String",
    "default": null
   },
   "isActive": {
    "t": "Boolean",
    "default": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "MenuRole": {
  "collection": "menuroles",
  "timestamps": true,
  "paths": {
   "menu": {
    "t": "ObjectId",
    "ref": "Menu",
    "required": true,
    "default": null
   },
   "userType": {
    "t": "ObjectId",
    "ref": "UserType",
    "required": true,
    "default": null
   },
   "status": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "add": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "update": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "delete": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "export": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "franchise": {
    "t": "ObjectId",
    "ref": "Franchise"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "modelQuestionPaper": {
  "collection": "modelquestionpapers",
  "timestamps": true,
  "paths": {
   "category": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "kind": {
    "t": "String",
    "required": true,
    "enum": [
     "Model Question Paper",
     "Answer Key"
    ]
   },
   "year": {
    "t": "String",
    "required": true,
    "trim": true,
    "match": "^\\d{4}$"
   },
   "title": {
    "t": "String",
    "trim": true
   },
   "attachment": {
    "t": "String",
    "required": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "oldQuestionPaper": {
  "collection": "oldquestionpapers",
  "timestamps": true,
  "paths": {
   "title": {
    "t": "String"
   },
   "attachment": {
    "t": "String"
   },
   "year": {
    "t": "String"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "OnlineExam": {
  "collection": "onlineexams",
  "timestamps": true,
  "paths": {
   "exam": {
    "t": "ObjectId",
    "ref": "ExamType",
    "required": true
   },
   "title": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "examType": {
    "t": "String",
    "enum": [
     "Trial",
     "Main"
    ],
    "required": true
   },
   "description": {
    "t": "String",
    "default": ""
   },
   "totalQuestions": {
    "t": "Number",
    "required": true,
    "min": 1
   },
   "duration": {
    "t": "Number",
    "required": true,
    "min": 1
   },
   "marksPerQuestion": {
    "t": "Number",
    "default": 1,
    "min": 0
   },
   "negativeMarking": {
    "t": "Number",
    "default": 0,
    "min": 0
   },
   "passingPercentage": {
    "t": "Number",
    "default": 40,
    "min": 0,
    "max": 100
   },
   "examDate": {
    "t": "Date"
   },
   "examEndDate": {
    "t": "Date"
   },
   "resultVisibility": {
    "t": "String",
    "enum": [
     "detailed",
     "score_only",
     "pass_fail"
    ],
    "default": "score_only"
   },
   "publishResult": {
    "t": "Boolean",
    "default": false
   },
   "publishedAt": {
    "t": "Date",
    "default": null
   },
   "practiceQuestionCount": {
    "t": "Number",
    "default": 10,
    "min": 1
   },
   "shuffleQuestions": {
    "t": "Boolean",
    "default": true
   },
   "status": {
    "t": "Boolean",
    "default": true
   },
   "createdBy": {
    "t": "ObjectId",
    "ref": "User"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "QuestionPool": {
  "collection": "questionpools",
  "timestamps": true,
  "paths": {
   "exam": {
    "t": "ObjectId",
    "ref": "ExamType",
    "required": true
   },
   "question": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "optionA": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "optionB": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "optionC": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "optionD": {
    "t": "String",
    "required": true,
    "trim": true
   },
   "correctAnswer": {
    "t": "String",
    "enum": [
     "A",
     "B",
     "C",
     "D"
    ],
    "required": true
   },
   "score": {
    "t": "Number",
    "default": 1,
    "min": 0
   },
   "description": {
    "t": "String",
    "default": ""
   },
   "sequence": {
    "t": "Number",
    "default": 0
   },
   "status": {
    "t": "Boolean",
    "default": true
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "RegnoCentreBlock": {
  "collection": "regnocentreblocks",
  "timestamps": true,
  "paths": {
   "_id": {
    "t": "String"
   },
   "block": {
    "t": "Number",
    "required": true
   },
   "used": {
    "t": "Number",
    "default": 0
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   }
  }
 },
 "ResultAndCertificates": {
  "collection": "resultandcertificates",
  "timestamps": false,
  "paths": {
   "hallTicket": {
    "t": "ObjectId",
    "ref": "HallTicket"
   },
   "score": {
    "t": "Number"
   },
   "grade": {
    "t": "String"
   },
   "_id": {
    "t": "ObjectId"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "SubMenu": {
  "collection": "submenus",
  "timestamps": true,
  "paths": {
   "label": {
    "t": "String",
    "required": true
   },
   "sequence": {
    "t": "Number",
    "required": true
   },
   "menu": {
    "t": "ObjectId",
    "ref": "Menu",
    "required": true
   },
   "icon": {
    "t": "String",
    "required": true
   },
   "status": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "isLink": {
    "t": "Boolean",
    "required": true,
    "default": false
   },
   "path": {
    "t": "String",
    "required": true
   },
   "element": {
    "t": "String",
    "required": true
   },
   "franchise": {
    "t": "ObjectId",
    "ref": "Franchise"
   },
   "itemOpenInSlug": {
    "t": "Boolean",
    "default": false
   },
   "menuGroup": {
    "t": "String",
    "default": ""
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "SubMenuRole": {
  "collection": "submenuroles",
  "timestamps": true,
  "paths": {
   "subMenu": {
    "t": "ObjectId",
    "ref": "SubMenu",
    "required": true,
    "default": null
   },
   "userType": {
    "t": "ObjectId",
    "ref": "UserType",
    "required": true,
    "default": null
   },
   "status": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "add": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "update": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "delete": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "export": {
    "t": "Boolean",
    "required": true,
    "default": true
   },
   "franchise": {
    "t": "ObjectId",
    "ref": "Franchise"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "Syllabus": {
  "collection": "syllabuses",
  "timestamps": true,
  "paths": {
   "syllabus": {
    "t": "String"
   },
   "attachment": {
    "t": "String"
   },
   "year": {
    "t": "String"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "User": {
  "collection": "users",
  "timestamps": true,
  "paths": {
   "name": {
    "t": "String"
   },
   "email": {
    "t": "String",
    "match": "\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Z|a-z]{2,}\\b",
    "required": true
   },
   "mobile": {
    "t": "String"
   },
   "district": {
    "t": "String"
   },
   "uid": {
    "t": "String"
   },
   "registrationType": {
    "t": "Number",
    "default": 0
   },
   "pushNotificationToken": {
    "t": "String",
    "default": ""
   },
   "password": {
    "t": "String",
    "hidden": true,
    "required": true
   },
   "image": {
    "t": "String"
   },
   "franchise": {
    "t": "ObjectId",
    "ref": "Franchise"
   },
   "userType": {
    "t": "ObjectId",
    "ref": "UserType"
   },
   "event": {
    "t": "ObjectId",
    "ref": "Event"
   },
   "districts": {
    "t": "ObjectId",
    "ref": "District"
   },
   "deletedDate": {
    "t": "Date"
   },
   "isDeleted": {
    "t": "Boolean",
    "default": false
   },
   "pin": {
    "t": "String",
    "hidden": true
   },
   "blocked": {
    "t": "Boolean",
    "default": false
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 },
 "UserType": {
  "collection": "usertypes",
  "timestamps": true,
  "paths": {
   "role": {
    "t": "String"
   },
   "roleDisplayName": {
    "t": "String"
   },
   "franchise": {
    "t": "ObjectId",
    "ref": "Franchise"
   },
   "idleMinutes": {
    "t": "Number",
    "default": 30
   },
   "loginTokenDuration": {
    "t": "String",
    "default": "1d"
   },
   "refreshTokenDuration": {
    "t": "String",
    "default": "30d"
   },
   "addedBy": {
    "t": "ObjectId",
    "ref": "User"
   },
   "_id": {
    "t": "ObjectId"
   },
   "createdAt": {
    "t": "Date"
   },
   "updatedAt": {
    "t": "Date"
   },
   "__v": {
    "t": "Number"
   }
  }
 }
};
