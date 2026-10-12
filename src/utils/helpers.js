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


//this give the date in the format of 2021-07-01T00:00
export const formatDate = (dateString) => {  
  const options = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' };
  const date = new Date(dateString);
  const formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}T${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  return formattedDate;
};


 //this give the date in the format of 01-07-2021
export function formatDMY(dateString) {        
  const date = new Date(dateString);
  const formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}T${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  return formattedDate;
}
