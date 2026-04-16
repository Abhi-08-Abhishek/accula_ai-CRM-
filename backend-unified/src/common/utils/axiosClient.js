import axios from "axios";

export const axiosClient = (req) => {
  return axios.create({
    headers: {
      Authorization: req.headers.authorization,
      "x-user-id": req.headers["x-user-id"],
      "x-company-id": req.headers["x-company-id"],
    },
  });
};
