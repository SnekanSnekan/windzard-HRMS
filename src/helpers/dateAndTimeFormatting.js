import moment from "moment";

export const getAntdFormInputRules = [
  {
    required: true,
    message: "Required",
  },
];

export const getDateFormat = (date) => {
  return moment(date).format("DD - MMMM - YYYY, h:mm A");
};

export const getDateMonthYearFormat = (date) => {
  return moment(date).format("DD - MMMM - YYYY");
};


export const getMonthYearFormat = (date) => {
  return moment(date).format("MMMM - YYYY");
};


export const formatFullDate = (dateString) => {
  return moment(dateString).format('YYYY-MM-DDTHH:mm:ss');
};

export const formatYMD = (isoDateString) => {
  return moment(isoDateString).format('YYYY-MM-DD');
};

// this will give the output as 2024-01-26.
export function formatDate(dateString, includeTime = false) {
  const format = includeTime ? 'YYYY-MM-DDTHH:mm' : 'YYYY-MM-DD';
  return moment(dateString).format(format);
}

// this will give the output as 01-Jan-1970 5.30 AM
export const formatDateTwo = (dateString) => {
  return moment(dateString).format('YYYY-MM-DDTHH:mm');
};

// this will give the output as January 26, 2024
export function formatDateAlphabetic(dateString) {
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return new Date(dateString).toLocaleDateString(undefined, options);
}

