"use client"
import React, { useState, useEffect } from "react";
import { Button, Divider, Modal, Table, message, Anchor, Popconfirm, Upload, Row, Col, AutoComplete, Input, Space, Form, Select } from "antd";
import { SearchOutlined } from '@ant-design/icons';
import TaskForm from "../../components/taskForm";
import { getDateFormat, getDateMonthYearFormat, getMonthYearFormat } from "../../utils/helpers";
import fileview from '../../../public/assets/fileview.png';
import fallback from '../../../public/assets/fallback.png';
import folders from '../../../public/uploads/004-folders.png';
import docs from '../../../public/assets/003-documentation.png';
import axios from "axios";
import Image from 'next/image';
import TaskFormAdmin from '../../components/TaskFormAdmin';
import moment from "moment";
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loaders from '../../components/Loaders';
import TaskFormEmployee from "../../components/taskFormEmployee";
import Search from "./Search/page";
import TaskBulkAssignForm from "../../components/TaskBulkAssigForm";

export default function Tasks() {
    const [showTaskForm, setShowTaskForm] = useState(false);
    const [showAdminTaskForm, setAdminShowTaskForm] = useState(false);
    const [tasks, setTasks] = useState([]);
    const { currentUser } = useSelector((state) => state.users);
    const [task, setTask] = useState(null);
    const [showViewTaskDesc, setShowViewTaskDesc] = useState(false);
    const { Link } = Anchor;
    const [updateTask, setUpdateTask] = useState(null);
    const [showImageModal, setShowImageModal] = useState(false);
    const [selectedImage, setSelectedImage] = useState('');
    const [file, setFile] = useState(null);
    const [allTasks, setAllTasks] = useState([]);
    const [allStaffTasks, setAllStaffTasks] = useState([]);
    const [allStatus, setAllStatus] = useState([]);
    const [allStates, setAllStates] = useState([]);
    const [users, setUsers] = useState([]);
    const [searchText, setSearchText] = useState('');
    const [searchMonth, setSearchMonth] = useState('');
    const [searchName, setSearchName] = useState('');
    const [searchEmail, setSearchEmail] = useState('');
    const [searchPhone, setSearchPhone] = useState('');
    const [searchAssignedTo, setSearchAssignedTo] = useState('');
    const [searchAssignedBy, setSearchAssignedBy] = useState('');
    const [searchStatus, setSearchStatus] = useState('');
    const [searchLocation, setSearchLocation] = useState('');
    const [searchClients, setSearchClients] = useState('');
    const [searchLastOrganisation, setSearchLastOrganisation] = useState('');
    const [searchSourcedFrom, setSearchSourcedFrom] = useState('');
    const dispatch = useDispatch();
    const { loading } = useSelector((state) => state.loaders);
    const [showEmployeeTaskForm, setShowEmployeeTaskForm] = useState();

    // For Page Size Pagination and Search
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);
    const [searchQuery, setSearchQuery] = useState('');
    const [showBulkAssignTaskForm, setShowBulkTaskAssignForm] = useState(false);
    const [selectedRowKeys, setSelectedRowKeys] = useState([]);
    const [selectedRowKeysId, setSelectedRowKeysId] = useState([]);
    const [selectedAssignedTo, setSelectedAssignedTo] = useState([]);
    const [showBulkAssign, setShowBulkAssign] = useState(false);
    const [rowBulkSelectedIds, setRowBulkSelectedIds] = useState([]);
    const [totalTasks, setTotalTasks] = useState();
    const [totalPages, setTotalPages] = useState();
    const [selectedExperienceIn, setSelectedExperienceIn] = useState();
    const [selectedCurrentOrganisation, setSelectedCurrentOrganisation] = useState();
    const [selectedCurrentCtc, setSelectedCurrentCtc] = useState();
    const [selectedCreatedDate, setSelectedCreatedDate] = useState();
    const [selectedUpdatedDate, setSelectedUpdatedDate] = useState();
    const [selectedCreatedDateRange, setSelectedCreatedDateRange] = useState([]);
    const [selectedUpdatedDateRange, setSelectedUpdatedDateRange] = useState([]);
    const [tableLoader, setTableLoader]=useState()

    const isAdmin = currentUser?.userType === "employer";
    const isEmployee = currentUser?.userType === "employee";

    const isSalesDept =
        currentUser?.department === "sales" ||
        currentUser?.department === "marketing" ||
        currentUser?.department === "telesales" ||
        currentUser?.department === "telemarketing" ||
        currentUser?.department === "bpo";

    const taskId = currentUser._id;

    const getAllTasks = async () => {
        const page = currentPage;
        const limit = pageSize;

        try {
            dispatch(SetLoading(true));
            let response;
            if (isAdmin) {
                response = await axios.get(`/api/tasks?page=${page}&limit=${limit}`);
            } else {
                response = await axios.get(`/api/tasks/${taskId}?page=${page}&limit=${limit}`);
            }
            setAllTasks(response.data.data);
            setTotalTasks(response.data.total);
            setCurrentPage(response.data.page);
            setTotalPages(response.data.totalPages);
            setTableLoader(false)
            message.info(response.data.message);
        } catch (error) {
            message.error(error.message);
        } finally {
            dispatch(SetLoading(false));
        }
    };

    const fetchFilteredTasks = async () => {
        const params = new URLSearchParams({
            page: currentPage,
            limit: pageSize,
            searchName: searchName || '',
            searchEmail: searchEmail || '',
            searchPhone: searchPhone || '',
            searchAssignedTo: searchAssignedTo || '',
            searchAssignedBy: searchAssignedBy || '',
            searchStatus: searchStatus || '',
            searchLocation: searchLocation || '',
            searchClients: searchClients || '',
            searchMonth: searchMonth || '',
            searchSourcedFrom: searchSourcedFrom || '',
            selectedExperienceIn: selectedExperienceIn?.id || '',
            selectedCurrentOrganisation: selectedCurrentOrganisation || '',
            selectedCurrentCtc: selectedCurrentCtc || '',
            selectedCreatedDate: selectedCreatedDate || '',
            selectedUpdatedDate: selectedUpdatedDate || '',
            //selectedCreatedDate: selectedCreatedDateRange || '',
           // selectedUpdatedDate: selectedUpdatedDateRange || '',
        }).toString();

        try {
            dispatch(SetLoading(true));
            let response;
            if (isAdmin) {
                response = await axios.get(`/api/tasks?${params}`);
            } else {
                response = await axios.get(`/api/tasks/${taskId}?${params}`);
            }

            setAllTasks(response.data.data);
            setTotalTasks(response.data.total);
            setTotalPages(response.data.totalPages);
            message.info('Filtered tasks fetched successfully.');
        } catch (error) {
            message.error('Error fetching tasks: ' + error.message);
        } finally {
            dispatch(SetLoading(false));
        }
    };

    useEffect(() => {
        fetchFilteredTasks();
    }, [currentPage, pageSize, searchName, searchEmail, searchPhone, searchAssignedTo, searchAssignedBy, searchStatus, searchLocation, searchClients, searchMonth, searchSourcedFrom, selectedExperienceIn, selectedCurrentOrganisation, selectedCurrentCtc, selectedCreatedDate, selectedUpdatedDate, selectedCreatedDateRange, setSelectedCreatedDateRange, selectedUpdatedDateRange, setSelectedUpdatedDateRange]);

    const handleReset = () => {
        setSearchMonth('');
        setSearchName('');
        setSearchEmail('');
        setSearchPhone('');
        setSearchAssignedTo('');
        setSearchAssignedBy('');
        setSearchStatus('');
        setSearchLocation('');
        setSearchClients('');
        setCurrentPage(1);
        setSelectedExperienceIn('');
        setSelectedCurrentOrganisation('');
        setSelectedCurrentCtc('');
        setSelectedCreatedDate('');
        setSelectedUpdatedDate('');
        setSearchSourcedFrom('');
        fetchFilteredTasks();
    };

    const getAllStates = async () => {
        dispatch(SetLoading(true));
        try {
            const response = await axios.get("/api/states");
            setAllStates(response.data.data);
            message.info("States List Refreshed");
        } catch (err) {
            message.error(err);
        } finally {
            dispatch(SetLoading(false));
        }
    };

    const getAllUsers = async () => {
        dispatch(SetLoading(true));
        try {
            const response = await axios.get("/api/users/allusers");
            setUsers(response?.data?.data);
            message.info("Users List Refreshed");
        } catch (err) {
            message.error(err);
        } finally {
            dispatch(SetLoading(false));
        }
    };

    const allAdminStatus = [
        'Call Unanswered ',
        'Call Back Later',
        'Number Incorrect Or Not In Use ',
        'Already Working',
        'No Response',
        'Followup',
        '2nd Followup',
        '3rd And Final Followup',
        'Switched Off',
        'Not Interested',
        'Expecting High Package',
        'No Openings In The Location',
        'Age Limit Exceeded',
        'Looking For Higher Role',
        'Interview Scheduled',
        'Interview Not Attended',
        'Interview Rescheduled',
        'Interview Needs To Be Scheduled',
        'Interview Feedback Pending',
        'Selected',
        'Rejected',
        'Abscond',
        'Assessment Link Shared ',
        'Assessment Completed',
        'Assessment Not Cleared',
        'Assessment Not Completed',
        'Assessment Status Pending',
        'Assessment Cleared',
        'Document Requested',
        'Document Shared',
        'Offer Released ',
        'Offer Pending',
        'Salary Discussion Pending',
        'Onboarding Processing',
        'Onboarding Completed',
        'Employee Code Pending',
        'Joined Organisation',
        'Scheduled For Different Company',
        'Interview Not Scheduled',
        'Profile Not Suitable for the Job Role',
        'Pending'
    ];

    const getAllStatus = async () => {
        dispatch(SetLoading(true));
        try {
            const response = await axios.get("/api/status");
            const apiStatus = response.data.data;
            const mergedStatuses = [...apiStatus, ...allAdminStatus.map(status => ({ name: status.trim() }))];
            setAllStatus(mergedStatuses);
            message.info("All Status received");
        } catch (err) {
            message.error("Error fetching status: " + (err.response?.statusText || err.message));
        } finally {
            dispatch(SetLoading(false));
        }
    };

    useEffect(() => {
        getAllTasks();
        getAllUsers();
        getAllStatus();
        getAllStates();
    }, []);

    const handleDelete = async (taskId) => {
        dispatch(SetLoading(true));
        try {
            const response = await axios.delete(`/api/tasks/${taskId}`);
            message.success(response.data.message);
            fetchFilteredTasks();
        } catch (error) {
            message.error(error.message);
        } finally {
            dispatch(SetLoading(false));
        }
    };

    const handleBulkDelete = async () => {
        dispatch(SetLoading(true));
        try {
            if (confirm('Delete Selected Data Are You Sure?')) {
                const taskIds = rowBulkSelectedIds;
                const response = await axios.request({
                    method: 'DELETE',
                    url: '/api/tasks',
                    data: { taskIds },
                });
                message.success(response.data.message);
                fetchFilteredTasks();
            }
        } catch (error) {
            message.error(error.message);
        } finally {
            dispatch(SetLoading(false));
        }
    };

    const handleImageClick = (image) => {
        setSelectedImage(image);
        setShowImageModal(true);
    };

    const handleImageModalClose = () => {
        setShowImageModal(false);
    };

    const handleFileChange = (file) => {
        setFile(file);
    };

    const handleFileUpload = async () => {
        if (file) {
            const reader = new FileReader();
            reader.onload = async (e) => {
                const data = e.target.result;
                const workbook = XLSX.read(data, { type: 'binary' });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const parsedData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                try {
                    const response = await axios.put('/api/task-management//update-task-from-csv', { parsedData });
                    message.success(response.data.message);
                } catch (error) {
                    message.error('An error occurred while updating the database.');
                }
            };
            reader.readAsBinaryString(file);
        } else {
            message.error('No file selected.');
        }
    };

    const handleExportCSV = () => {
        const csvData = tasks.map((item) => [
            item.candidateName,
            item.candidateEmail,
        ]);
        const header = ['Name', 'Email'];
        const csvContent = [header, ...csvData].map((row) => row.join(',')).join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.setAttribute('download', 'exported-data.csv');
        link.click();
    };

    const handleTableSearchAndPageSize = (pagination) => {
        setCurrentPage(pagination.current);
        setPageSize(pagination.pageSize);
    };

    const columns = [
        {
            title: 'No',
            width: 80,
            fixed: 'left',
            render: (text, record, index) => ((currentPage - 1) * pageSize) + index + 1,
        },
        {
            title: "File",
            dataIndex: "files",
            width: 80,
            key: 'files',
            fixed: 'left',
            render: (text, record) => {
                const fileName = text.split('?')[0];
                const fileExtension = fileName.split('.').pop();
                let imageSrc;
                if (record?.manualTask) {
                    imageSrc = "/uploads/manual.png";
                } else if (fileExtension === 'pdf') {
                    imageSrc = "/uploads/pdf.png";
                } else if (fileExtension === 'doc' || fileExtension === 'docx') {
                    imageSrc = "/uploads/default.png";
                } else if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif'].includes(fileExtension)) {
                    imageSrc = "/uploads/images.png";
                } else {
                    imageSrc = "/uploads/folder.png";
                }
                return (
                    <div>
                        <a href={record?.files} target="_blank" rel="noopener noreferrer" download>
                            <Image src={imageSrc} alt="Folder Logo" width={40} height={40} priority />
                        </a>
                    </div>
                );
            }
        },
        {
            title: "Name",
            dataIndex: "candidateName",
            width: 80,
            key: 'candidateName',
            render: (text) => text || '-',
            sorter: (a, b) => a.candidateName.localeCompare(b.candidateName),
        },
        {
            title: "Email",
            dataIndex: "candidateEmail",
            width: 80,
            key: "candidateEmail",
            render: (text) => text || '-',
            sorter: (a, b) => a.candidateEmail.localeCompare(b.candidateEmail),
        },
        {
            title: "Phone",
            dataIndex: "candidatePhone",
            width: 80,
            key: 'candidatePhone',
            render: (text) => text || '-',
            sorter: (a, b) => a.candidatePhone.length - b.candidatePhone.length,
        },
        {
            title: "Interview Date",
            dataIndex: "statusInterviewDate",
            width: 80,
            key: "statusInterviewDate",
            sorter: (a, b) => new Date(a.statusInterviewDate) - new Date(b.statusInterviewDate),
            render: (text) => text ? getDateMonthYearFormat(text) : '-'
        },
        {
            title: "Clients",
            dataIndex: ['client', 'clientName'],
            width: 80,
            key: 'clientName',
            render: (text) => text || '-',
        },
        {
            title: "Location",
            dataIndex: "candidateLocation",
            width: 80,
            key: 'candidateLocation',
            render: (text) => text || '-',
        },
        {
            title: "Current Ctc",
            dataIndex: "currentCtc",
            width: 80,
            key: 'currentCtc',
            render: (text) => text || '-',
        },
        {
            title: "Experienced In",
            dataIndex: ['experienceIn', 'name'],
           
            width: 80,
            key: 'experienceIn',
            render: (text) => text || '-',
        },
        {
            title: "Current Organisation",
            dataIndex: "CurrentOrganisation",
            width: 80,
            key: 'CurrentOrganisation',
            render: (text) => text || '-',
        },
        {
            title: "Sourced From",
            dataIndex: "sourcedFrom",
            width: 80,
            key: 'sourcedFrom',
            render: (text) => text || '-',
        },
        {
            title: "Status",
            dataIndex: "taskStatus",
            width: 80,
            key: 'taskStatus',
            render: (text) => text ? (
                <div style={{ width: '75%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {text}
                </div>
            ) : '-',
        },
        {
            title: "Assigned By",
            dataIndex: ["assignedBy", "email"],
            width: 80,
            key: 'assignedByEmail',
            render: (text) => text || '-',
        },
        {
            title: "Assigned To",
            dataIndex: ["assignedTo", "email"],
            width: 80,
            key: 'assignedToEmail',
            render: (text) => text || '-',
        },
        {
            title: "Created At",
            dataIndex: "createdAt",
            render: (text) => text ? getDateFormat(text) : "-",
        },
        // {
        //     title: "Updated At",
        //     dataIndex: "updatedAt",
        //     key: "updatedAt",
        //     render: (text) => text ? getDateFormat(text) : "-",
        //     sorter: (a, b) => new Date(a.updatedAt) - new Date(b.updatedAt),
        // },
        {
            title: "Updated At",
            dataIndex: "updatedAt",
            key: "updatedAt",
            render: (text) => text ? getDateFormat(text) : "-",
            sorter: (a, b) => new Date(a.updatedAt) - new Date(b.updatedAt), // Sorts by full date and time
           // defaultSortOrder: 'descend',  // Change to 'descend' for descending order

            onFilter: (value, record) => {
                // Example: Filter by selected date (formatted as 'DD-MM-YYYY')
                const recordDate = new Date(record.updatedAt).toLocaleDateString('en-GB');
                return recordDate === value;
            }
            
        },
        {
            title: 'Action',
            width: 80,
            key: 'operation',
            fixed: 'right',
            width: '150px',
            render: (text, record) => {
                return (
                    <div className="flex gap-4">
                        <Button
                            onClick={() => {
                                setUpdateTask(record);
                                setShowTaskForm(true);
                            }}
                        >
                            <span className="ri-pencil-line"></span>
                        </Button>
                        {isAdmin && (
                            <Popconfirm
                                title="Are you sure you want to delete this record?"
                                onConfirm={() => handleDelete(record._id)}
                                okText="Yes"
                                cancelText="No"
                            >
                                <Button type="primary" danger className="ri-delete-bin-line"></Button>
                            </Popconfirm>
                        )}
                    </div>
                );
            },
        },
    ];

    const handleBulkAssign = async () => {
        try {
            const updateData = {
                taskIds: rowBulkSelectedIds,
                assignedTo: selectedAssignedTo,
                taskStatus: 'pending'
            };

            const response = await axios.put('/api/tasks', updateData);
            message.success(response.data.message);
            fetchFilteredTasks();
            setSelectedRowKeys([]);
            Router.push('/tasks')
        } catch (error) {
            message.error('An error occurred during bulk assignment.');
        }
    };

    return (
        allTasks && <div>
            <div className="flex justify-end">
                {isAdmin && (
                    <Button
                        type="default"
                        onClick={() => {
                            setAdminShowTaskForm(true);
                        }}
                    >
                        Add Task
                    </Button>
                )}

                {!isAdmin && (
                    <Button
                        type="default"
                        onClick={() => {
                            setShowEmployeeTaskForm(true);
                        }}
                    >
                        Add Task emp
                    </Button>
                )}

                {isAdmin && (
                    <Button type="primary" style={{ background: '#178048' }} onClick={handleExportCSV}>
                        Export as CSV
                    </Button>
                )}

                {isAdmin && showBulkAssign && (
                    <Button
                        type="primary"
                        style={{ background: '#ffbc08' }}
                        className="ri-pencil-line"
                        onClick={() => {
                            setShowBulkTaskAssignForm(true);
                        }}
                    >
                        Edit Selected
                    </Button>
                )}

                {isAdmin && showBulkAssign && (
                    <Button type="primary" danger className="ri-delete-bin-line" onClick={handleBulkDelete}>
                        Delete Selected
                    </Button>
                )}
            </div>

            <div className="py-5">
                <Search
                    setSearchMonth={setSearchMonth}
                    setSearchName={setSearchName}
                    searchName={searchName}
                    setSearchEmail={setSearchEmail}
                    searchEmail={searchEmail}
                    setSearchPhone={setSearchPhone}
                    searchPhone={searchPhone}
                    setSearchAssignedTo={setSearchAssignedTo}
                    searchAssignedTo={searchAssignedTo}
                    setSearchAssignedBy={setSearchAssignedBy}
                    searchAssignedBy={searchAssignedBy}
                    setSearchStatus={setSearchStatus}
                    searchStatus={searchStatus}
                    setSearchLocation={setSearchLocation}
                    searchLocation={searchLocation}
                    setSearchClients={setSearchClients}
                    searchClients={searchClients}
                    setSearchLastOrganisation={setSearchLastOrganisation}
                    searchSourcedFrom={searchSourcedFrom}
                    setSearchSourcedFrom={setSearchSourcedFrom}
                    handleReset={handleReset}
                    allTasks={allTasks}
                    allStatus={allStatus}
                    users={users}
                    setSelectedExperienceIn={setSelectedExperienceIn}
                    selectedExperienceIn={selectedExperienceIn}
                    setSelectedCurrentOrganisation={setSelectedCurrentOrganisation}
                    selectedCurrentOrganisation={selectedCurrentOrganisation}
                    setSelectedCurrentCtc={setSelectedCurrentCtc}
                    selectedCurrentCtc={selectedCurrentCtc}
                    setSelectedCreatedDate={setSelectedCreatedDate}
                    selectedCreatedDate={selectedCreatedDate}
                    setSelectedUpdatedDate={setSelectedUpdatedDate}
                    selectedUpdatedDate={selectedUpdatedDate}
                    selectedCreatedDateRange  = {selectedCreatedDateRange}
                    setSelectedCreatedDateRange = {setSelectedCreatedDateRange}
                    selectedUpdatedDateRange= {selectedUpdatedDateRange}
                    setSelectedUpdatedDateRange= {setSelectedUpdatedDateRange}
                />
            </div>

            {allTasks && (
                <div className="table-container">
                    <Table
                        rowClassName="custom-row"
                        columns={columns}
                        dataSource={allTasks}
                        onChange={handleTableSearchAndPageSize}
                        bordered
                        size="small"
                        align="left"
                        pagination={{
                            current: currentPage,
                            pageSize: pageSize,
                            total: totalTasks
                        }}
                        scroll={{ y: 1200, x: 'max-content' }}
                        loading={tableLoader}
                        rowKey="_id"
                        rowSelection={{
                            onChange: (selectedRowKeys) => {
                                setRowBulkSelectedIds(selectedRowKeys);
                                setShowBulkAssign(selectedRowKeys.length >= 1);
                            },
                            getCheckboxProps: record => ({
                                name: record.name,
                            }),
                        }}
                    />
                </div>
            )}

            {showTaskForm && (
                <TaskForm
                    showTaskForm={showTaskForm}
                    setShowTaskForm={setShowTaskForm}
                    task={updateTask}
                    reloadData={fetchFilteredTasks}
                />
            )}

            {showEmployeeTaskForm && (
                <TaskFormEmployee
                    showEmployeeTaskForm={showEmployeeTaskForm}
                    setShowEmployeeTaskForm={setShowEmployeeTaskForm}
                    task={updateTask}
                    reloadData={fetchFilteredTasks}
                />
            )}

            <TaskFormAdmin
                showAdminTaskForm={showAdminTaskForm}
                setAdminShowTaskForm={setAdminShowTaskForm}
                reloadData={fetchFilteredTasks}
            />

            <TaskBulkAssignForm
                showBulkAssignTaskForm={showBulkAssignTaskForm}
                setShowBulkTaskAssignForm={setShowBulkTaskAssignForm}
                rowBulkSelectedIds={rowBulkSelectedIds}
                users={users}
                reloadData={fetchFilteredTasks}
            />

            <Modal open={showImageModal} onCancel={handleImageModalClose} footer={null}>
                <img src={selectedImage ? selectedImage : fallback} alt="Image" style={{ maxWidth: '100%' }} />
            </Modal>

            {showViewTaskDesc && (
                <Modal
                    title="TASK DETAILS"
                    open={showViewTaskDesc}
                    onCancel={() => setShowViewTaskDesc(false)}
                    centered
                    footer={null}
                    width={700}
                >
                    <Divider />
                    <div className="flex flex-col">
                        <span className="text-md text-primary font-semibold">
                            {task.name}
                        </span>
                        <span className="text-[14px] text-gray-500">
                            {task.description}
                        </span>
                        <div className="flex gap-5">
                            {task.attachments.map((image) => (
                                <img
                                    src={image}
                                    alt=""
                                    className="w-40 h-40 object-cover mt-2 p-2 border border-solid rounded border-gray-500"
                                />
                            ))}
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    );
}
