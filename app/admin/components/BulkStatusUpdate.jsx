"use client";

import { useState } from "react";
import { Modal, Select, Button, message, Form, DatePicker, Card, Row, Col, Checkbox, Alert } from "antd";
import { CheckSquareOutlined, CloseSquareOutlined } from "@ant-design/icons";

const { Option } = Select;
const { RangePicker } = DatePicker;

export default function BulkStatusUpdate({ 
  submissions = [], 
  onSuccess, 
  disabled = false 
}) {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [selectedSubmissions, setSelectedSubmissions] = useState([]);
  const [updateMode, setUpdateMode] = useState("selected"); // "selected" or "filtered"

  const showModal = () => {
    setIsModalVisible(true);
    setSelectedSubmissions([]);
    setUpdateMode("selected");
    form.resetFields();
  };

  const handleCancel = () => {
    setIsModalVisible(false);
    setSelectedSubmissions([]);
    setUpdateMode("selected");
    form.resetFields();
  };

  const handleBulkUpdate = async (values) => {
    setLoading(true);
    
    try {
      const { status, updateMode: mode, filterCriteria } = values;
      
      let requestBody = { status };
      
      if (mode === "selected") {
        if (selectedSubmissions.length === 0) {
          message.error("Pilih minimal satu pengajuan untuk diupdate");
          setLoading(false);
          return;
        }
        requestBody.submissionIds = selectedSubmissions;
      } else {
        requestBody.filterCriteria = filterCriteria;
      }

      const response = await fetch("/api/admin/submissions/bulk-status", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-cache",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(requestBody),
      });

      const result = await response.json();

      if (response.ok) {
        message.success(
          `Berhasil mengupdate ${result.valid_count} dari ${result.total_checked} pengajuan`
        );
        
        if (result.invalid_count > 0) {
          message.warning(
            `${result.invalid_count} pengajuan tidak dapat diupdate karena transisi status tidak valid`
          );
        }
        
        handleCancel();
        onSuccess?.();
      } else {
        message.error(result.message || "Gagal mengupdate status");
        
        if (result.invalid_transitions && result.invalid_transitions.length > 0) {
          console.log("Invalid transitions:", result.invalid_transitions);
        }
      }
    } catch (error) {
      console.error("Bulk update error:", error);
      message.error("Terjadi kesalahan jaringan");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAll = (checked) => {
    if (checked) {
      setSelectedSubmissions(submissions.map(s => s.id));
    } else {
      setSelectedSubmissions([]);
    }
  };

  const handleSelectSubmission = (submissionId, checked) => {
    if (checked) {
      setSelectedSubmissions(prev => [...prev, submissionId]);
    } else {
      setSelectedSubmissions(prev => prev.filter(id => id !== submissionId));
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case "PENGAJUAN_BARU":
        return "Pengajuan Baru";
      case "DIPROSES":
        return "Sedang Diproses";
      case "SELESAI":
        return "Selesai";
      case "DITOLAK":
        return "Ditolak";
      default:
        return status;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "PENGAJUAN_BARU":
        return "text-yellow-600 bg-yellow-50";
      case "DIPROSES":
        return "text-blue-600 bg-blue-50";
      case "SELESAI":
        return "text-green-600 bg-green-50";
      case "DITOLAK":
        return "text-red-600 bg-red-50";
      default:
        return "text-gray-600 bg-gray-50";
    }
  };

  const getNextAllowedStatuses = (currentStatus) => {
    const forwardMap = {
      PENGAJUAN_BARU: ["DIPROSES"],
      DIPROSES: ["SELESAI"],
      SELESAI: [],
      DITOLAK: [],
    };
    return forwardMap[currentStatus] || [];
  };

  const canUpdateToStatus = (currentStatus, targetStatus) => {
    if (currentStatus === targetStatus) return false;
    const allowedNext = getNextAllowedStatuses(currentStatus);
    return allowedNext.includes(targetStatus);
  };

  return (
    <>
      <Button
        type="primary"
        icon={<CheckSquareOutlined />}
        onClick={showModal}
        disabled={disabled || submissions.length === 0}
        className="bg-green-600 hover:bg-green-700 border-green-600 hover:border-green-700"
      >
        Update Status
      </Button>

      <Modal
        title="Update Status Secara Bulk"
        open={isModalVisible}
        onCancel={handleCancel}
        footer={null}
        width={800}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleBulkUpdate}
          initialValues={{
            updateMode: "selected"
          }}
        >
          <Form.Item
            name="updateMode"
            label="Mode Update"
            rules={[{ required: true, message: "Pilih mode update" }]}
          >
            <Select onChange={setUpdateMode}>
              <Option value="selected">Update Pengajuan Terpilih</Option>
              <Option value="filtered">Update Berdasarkan Filter</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="status"
            label="Status Baru"
            rules={[{ required: true, message: "Pilih status baru" }]}
          >
            <Select placeholder="Pilih status baru">
              <Option value="PENGAJUAN_BARU">Pengajuan Baru</Option>
              <Option value="DIPROSES">Sedang Diproses</Option>
              <Option value="SELESAI">Selesai</Option>
              <Option value="DITOLAK">Ditolak</Option>
            </Select>
          </Form.Item>

          {updateMode === "selected" && (
            <Form.Item label="Pilih Pengajuan">
              <Card size="small" className="max-h-96 overflow-y-auto">
                <div className="mb-3">
                  <Checkbox
                    checked={selectedSubmissions.length === submissions.length && submissions.length > 0}
                    indeterminate={selectedSubmissions.length > 0 && selectedSubmissions.length < submissions.length}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                  >
                    <strong>Pilih Semua ({submissions.length} pengajuan)</strong>
                  </Checkbox>
                </div>
                
                <div className="space-y-2">
                  {submissions.map((submission) => (
                    <div key={submission.id} className="flex items-center space-x-2 p-2 border rounded">
                  <Checkbox
                    checked={selectedSubmissions.includes(submission.id)}
                    onChange={(e) => handleSelectSubmission(submission.id, e.target.checked)}
                  >
                    Update
                  </Checkbox>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">
                          {submission.nama}
                        </div>
                        <div className="text-xs text-gray-500 truncate">
                          {submission.tracking_code}
                        </div>
                        <div className="text-xs text-gray-500">
                          {submission.jenis_layanan}
                        </div>
                      </div>
                      <div className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(submission.status)}`}>
                        {getStatusText(submission.status)}
                      </div>
                    </div>
                  ))}
                </div>
                
                {selectedSubmissions.length > 0 && (
                  <Alert
                    message={`${selectedSubmissions.length} pengajuan dipilih`}
                    type="info"
                    showIcon
                    className="mt-3"
                  />
                )}
              </Card>
            </Form.Item>
          )}

          {updateMode === "filtered" && (
            <Form.Item label="Filter Kriteria">
              <Card size="small">
                <Row gutter={[16, 16]}>
                  <Col span={12}>
                    <Form.Item
                      name={["filterCriteria", "statusFilter"]}
                      label="Status Saat Ini"
                    >
                      <Select placeholder="Pilih status">
                        <Option value="ALL">Semua Status</Option>
                        <Option value="PENGAJUAN_BARU">Pengajuan Baru</Option>
                        <Option value="DIPROSES">Sedang Diproses</Option>
                        <Option value="SELESAI">Selesai</Option>
                        <Option value="DITOLAK">Ditolak</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      name={["filterCriteria", "jenisLayanan"]}
                      label="Jenis Layanan"
                    >
                      <Select placeholder="Pilih jenis layanan">
                        <Option value="ALL">Semua Jenis Layanan</Option>
                        {/* Add dynamic options based on your data */}
                        <Option value="KTP">KTP</Option>
                        <Option value="KK">KK</Option>
                        <Option value="SKTM">SKTM</Option>
                        <Option value="SURAT_PINDAH">Surat Pindah</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                  <Col span={24}>
                    <Form.Item
                      name={["filterCriteria", "dateRange"]}
                      label="Tanggal Pengajuan"
                    >
                      <RangePicker
                        style={{ width: "100%" }}
                        placeholder={["Tanggal Mulai", "Tanggal Akhir"]}
                      />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            </Form.Item>
          )}

          <Form.Item className="mb-0">
            <div className="flex justify-end space-x-2">
              <Button onClick={handleCancel} disabled={loading}>
                Batal
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                className="bg-green-600 hover:bg-green-700 border-green-600 hover:border-green-700"
              >
                Update Status
              </Button>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
